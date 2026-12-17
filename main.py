"""
Relic Picker v5 — entry point.
Launches a pywebview window with the web frontend.
"""

import sys
import os


def _alloc_console():
    """Allocate a dedicated console window on Windows.

    When built with --windowed the process has no console at all.
    AllocConsole() creates a new console window so stdout/stderr/stdin
    are visible — useful for debugging and fallback mode.

    Set the RELICPICKER_NO_CONSOLE env var to suppress it.
    """
    if sys.platform != "win32":
        return
    if os.environ.get("RELICPICKER_NO_CONSOLE"):
        return
    import ctypes
    kernel32 = ctypes.windll.kernel32
    if not kernel32.AllocConsole():
        return
    try:
        sys.stdout = open("CONOUT$", "w", encoding="utf-8")
        sys.stderr = open("CONOUT$", "w", encoding="utf-8")
        sys.stdin = open("CONIN$", "r", encoding="utf-8")
    except OSError:
        pass

    # Update existing logging handlers to use the new console stream
    for handler in logging.root.handlers[:]:
        if isinstance(handler, logging.StreamHandler):
            handler.stream = sys.stderr


import json
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("relicpicker")

# Ensure v5/ is on the path for imports
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

STATIC_DIR = os.path.join(BASE_DIR, "static", "dist")


def _frontend_path() -> str:
    """Return the Vite-built frontend entry point."""
    path = os.path.join(STATIC_DIR, "index.html")
    if not os.path.exists(path):
        raise FileNotFoundError(
            "前端尚未构建。请运行: cd frontend && npm ci && npm run build"
        )
    return path


def create_api():
    """Create the API bridge instance."""
    from api import RelicPickerAPI
    return RelicPickerAPI()


def _create_http_server(api, port: int = 0):
    """Create a loopback-only static/API server for either frontend mode."""
    from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

    class APIHandler(SimpleHTTPRequestHandler):
        _api = api

        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=STATIC_DIR, **kwargs)

        def do_POST(self):
            if self.path != "/api/call":
                self._send_json({"ok": False, "error": "Not found"}, 404)
                return
            try:
                content_length = int(self.headers.get("Content-Length", 0))
                data = json.loads(self.rfile.read(content_length))
                method = data.get("method")
                args = data.get("args", [])
                kwargs = data.get("kwargs", {})
                log.info("API call: %s(%s)", method, args)
                func = getattr(self._api, method)
                result = func(*args, **kwargs)
                self._send_json({"ok": True, "data": result})
            except Exception as e:
                log.error("API error: %s", e)
                self._send_json({"ok": False, "error": str(e)})

        def _send_json(self, data, status=200):
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(json.dumps(data, ensure_ascii=False).encode("utf-8"))

    return ThreadingHTTPServer(("127.0.0.1", port), APIHandler)


def try_pywebview(debug=False):
    """Attempt to start with pywebview and a loopback static server."""
    import threading

    server = None
    server_thread = None
    try:
        import webview

        _frontend_path()
        api = create_api()
        # Chromium blocks external ES modules under file://. Serving the same
        # Vite build over loopback keeps code splitting and pywebview working.
        server = _create_http_server(api)
        server_thread = threading.Thread(target=server.serve_forever, daemon=True)
        server_thread.start()
        frontend_url = f"http://127.0.0.1:{server.server_port}/"

        from version import __version__
        # WebView2 hardware acceleration can intermittently lose its GPU
        # composition surface on some Windows drivers, leaving the webview
        # completely black while the native window stays responsive.
        os.environ.setdefault(
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
            "--disable-gpu --disable-gpu-compositing",
        )
        webview.create_window(
            title=f"RelicPicker v{__version__}",
            url=frontend_url,
            js_api=api,
            width=900,
            height=700,
            min_size=(680, 500),
            resizable=True,
            background_color="#111318",
        )
        webview.start(debug=debug)
    except ImportError:
        log.error("pywebview 未安装。请运行: pip install pywebview")
        return False
    except Exception as e:
        if "WebView2" in str(e) or "edge" in str(e).lower():
            log.warning("WebView2 不可用: %s", e)
        else:
            log.error("pywebview 启动失败: %s", e)
        return False
    finally:
        if server is not None:
            server.shutdown()
            server.server_close()
        if server_thread is not None:
            server_thread.join(timeout=2)
    return True


def try_browser_fallback():
    """Fallback: start a local HTTP server and open browser."""
    import webbrowser

    log.warning("pywebview 不可用，使用浏览器模式。")
    _frontend_path()
    _alloc_console()
    api = create_api()
    server = _create_http_server(api, port=8080)
    log.info("浏览器模式启动: http://127.0.0.1:%d", server.server_port)
    webbrowser.open(f"http://127.0.0.1:{server.server_port}")
    log.info("按 Ctrl+C 退出。")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        log.info("已退出。")
    finally:
        server.shutdown()
        server.server_close()


def _settings_path() -> str:
    """Return the path to settings.json."""
    if getattr(sys, "frozen", False):
        app_dir = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "RelicPicker")
    else:
        app_dir = BASE_DIR
    return os.path.join(app_dir, "settings.json")


SETTINGS_VERSION = 1


def _migrate_settings() -> None:
    """Read, migrate, and write back settings.json if format is outdated."""
    path = _settings_path()
    config = {}
    if os.path.exists(path):
        try:
            config = json.load(open(path, encoding="utf-8"))
        except Exception:
            return

    version = config.get("config_version", 0)

    # V0 -> V1: first version tag — no structural changes
    if version < 1:
        version = 1

    # Future migrations go here:
    # if version < 2:
    #     config["new_field"] = default_value
    #     version = 2

    if config.get("config_version") != version:
        config["config_version"] = version
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(config, f, ensure_ascii=False, indent=2)
        except Exception:
            pass


def _read_config() -> dict:
    """Read the app settings.json (same location as api.py uses)."""
    path = _settings_path()
    try:
        if os.path.exists(path):
            return json.load(open(path, encoding="utf-8"))
    except Exception:
        pass
    return {}


def main():
    os.chdir(BASE_DIR)

    _migrate_settings()

    debug = "--debug" in sys.argv

    if "--console" in sys.argv:
        _alloc_console()

    force_browser = "--browser" in sys.argv or "--http" in sys.argv

    if not force_browser:
        config = _read_config()
        if config.get("browser_mode"):
            force_browser = True

    if force_browser:
        try_browser_fallback()
    elif not try_pywebview(debug=debug):
        try_browser_fallback()


if __name__ == "__main__":
    main()
