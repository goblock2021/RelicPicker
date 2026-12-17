"""Apply a relic selection to the local offline Nightreign 1.3.3.0 session."""

import ctypes as ct
import struct
import sys
import threading
from collections import defaultdict
from contextlib import contextmanager


_apply_lock = threading.Lock()
_ITEM = "ItemTableParam"
_EFFECT = "AttachEffectTableParam"
_HEADER = struct.Struct("<i4xQ8x")
_SHOP_ROW = struct.Struct("<iH")
_WEIGHTS = struct.Struct("<Hh")


def _game_pid(kernel):
    class ProcessEntry(ct.Structure):
        _fields_ = [
            ("size", ct.c_uint32), ("usage", ct.c_uint32), ("pid", ct.c_uint32),
            ("heap", ct.c_size_t), ("module", ct.c_uint32), ("threads", ct.c_uint32),
            ("parent", ct.c_uint32), ("priority", ct.c_int32), ("flags", ct.c_uint32),
            ("filename", ct.c_wchar * 260),
        ]

    kernel.CreateToolhelp32Snapshot.restype = ct.c_void_p
    snapshot = ct.c_void_p(kernel.CreateToolhelp32Snapshot(2, 0))
    if snapshot.value == ct.c_void_p(-1).value:
        raise ct.WinError(ct.get_last_error())
    entry = ProcessEntry()
    entry.size = ct.sizeof(entry)
    matches = []
    try:
        found = kernel.Process32FirstW(snapshot, ct.byref(entry))
        while found:
            if entry.filename.casefold() == "nightreign.exe":
                matches.append(entry.pid)
            found = kernel.Process32NextW(snapshot, ct.byref(entry))
    finally:
        kernel.CloseHandle(snapshot)
    if not matches:
        raise RuntimeError("请先启动黑夜君临并进入离线游戏。")
    if len(matches) != 1:
        raise RuntimeError("检测到多个黑夜君临进程，请只保留一个。")
    return matches[0]


@contextmanager
def _open_game():
    if sys.platform != "win32" or ct.sizeof(ct.c_void_p) != 8:
        raise RuntimeError("应用遗物需要 64 位 Windows 环境。")
    kernel = ct.WinDLL("kernel32", use_last_error=True)
    kernel.OpenProcess.restype = ct.c_void_p
    # PROCESS_QUERY_INFORMATION | VM_OPERATION | VM_READ | VM_WRITE
    handle = ct.c_void_p(kernel.OpenProcess(0x438, False, _game_pid(kernel)))
    if not handle:
        raise RuntimeError("无法访问黑夜君临，请确认游戏已在离线模组环境中启动。")
    try:
        base = ct.c_void_p()
        needed = ct.c_uint32()
        if not kernel.K32EnumProcessModules(handle, ct.byref(base), ct.sizeof(base), ct.byref(needed)):
            raise ct.WinError(ct.get_last_error())
        if not base.value:
            raise RuntimeError("黑夜君临还在启动，请稍后重试。")

        def read(address, size):
            buffer = ct.create_string_buffer(size)
            copied = ct.c_size_t()
            if not kernel.ReadProcessMemory(handle, ct.c_void_p(address), buffer, size, ct.byref(copied)):
                raise ct.WinError(ct.get_last_error())
            if copied.value != size:
                raise RuntimeError("读取游戏参数不完整。")
            return buffer.raw

        def write(address, value):
            copied = ct.c_size_t()
            if not kernel.WriteProcessMemory(handle, ct.c_void_p(address), value, len(value), ct.byref(copied)):
                raise ct.WinError(ct.get_last_error())
            if copied.value != len(value):
                raise RuntimeError("写入游戏参数不完整。")

        # Fixed 1.3.3.0 executable layout. Check the exact repository reference
        # before following it. Both table slots are in the same repository.
        signature = bytes.fromhex("48 8b 0d 56 e5 d8 02 45 33 c0 41 8d 50 01 e8")
        if read(base.value + 0xE9A323, len(signature)) != signature:
            raise RuntimeError("当前只支持黑夜君临 1.3.3.0，请检查游戏版本。")

        def pointer(address):
            value = int.from_bytes(read(address, 8), "little")
            if not 0x10000 <= value < 2**47:
                raise RuntimeError("游戏参数尚未加载，请进入游戏后重试。")
            return value

        def tables():
            repo = pointer(base.value + 0x3C28880)
            return {
                name: pointer(pointer(pointer(repo + slot) + 0x80) + 0x80)
                for name, slot in ((_ITEM, 0x6B8), (_EFFECT, 0x34D8))
            }

        yield tables, read, write
    finally:
        kernel.CloseHandle(handle)


def _locate_rows(read, base, ids):
    """Index repeated IDs by occurrence within that ID, as in the vanilla table."""
    count = int.from_bytes(read(base + 10, 4), "little")
    if not 0 < count <= 100_000:
        raise RuntimeError("游戏参数表行数异常，请确认游戏版本。")
    entries = read(base + 64, count * _HEADER.size)
    rows = defaultdict(list)
    seen = set()
    for row_id, offset in _HEADER.iter_unpack(entries):
        if row_id not in ids:
            continue
        if not 64 + len(entries) <= offset < 16 * 1024 * 1024 or offset in seen:
            raise RuntimeError(f"参数行 {row_id} 位置异常。")
        seen.add(offset)
        rows[row_id].append(base + offset)
    return rows


def _plan(data, tables, read, path, pool_targets):
    shops = {node["table_id"]: node["item_id"] for node in path}
    if not shops or len(shops) != len(path) or not pool_targets:
        raise ValueError("请选择有效的商店、遗物和词条。")
    changes = []
    for table, targets in ((_ITEM, shops), (_EFFECT, pool_targets)):
        live = _locate_rows(read, tables[table], targets)
        for group, target in targets.items():
            rows = data.get_param_rows(table, group)
            if not rows or len(rows) != len(live[group]):
                raise RuntimeError(f"{table} 的 {group} 行数与内置数据不一致。")
            if table == _ITEM:
                if target not in {int(r["fields"]["itemId"]) for r in rows}:
                    raise ValueError(f"商店 {group} 中缺少目标物品。")
            elif not target or not set(target).issubset(r["row_index"] for r in rows):
                raise ValueError(f"词条池 {group} 中缺少所选行。")

            original_ids = []
            current_ids = []
            for row, address in zip(rows, live[group], strict=True):
                if table == _ITEM:
                    # ItemTableParam has no DLC field. Quantity follows chanceWeight.
                    original_ids.append(int(row["fields"]["itemId"]))
                    current_ids.append(struct.unpack("<i", read(address + 8, 4))[0])
                    value = _SHOP_ROW.pack(target, 1)
                else:
                    original_ids.append(int(row["fields"]["attachEffectId"]))
                    current_ids.append(struct.unpack("<i", read(address + 4, 4))[0])
                    value = _WEIGHTS.pack(int(row["row_index"] in target), -1)
                changes.append((address + 8, read(address + 8, len(value)), value))

            # A previous application redirects all entries of a shop to one child.
            redirected = table == _ITEM and len(set(current_ids)) == 1 and current_ids[0] in original_ids
            if original_ids != current_ids and not redirected:
                raise RuntimeError(f"{table} 的 {group} 行顺序或内容与内置数据不一致。")
    return changes


def apply_relic(data, path: list[dict], pool_targets: dict[int, list[int]]) -> None:
    """Validate both tables, apply one selection and verify all selected groups."""
    with _apply_lock, _open_game() as (tables, read, write):
        initial = tables()
        changes = _plan(data, initial, read, path, pool_targets)
        if tables() != initial:
            raise RuntimeError("游戏正在切换场景，请稍后重试。")
        attempted = []
        try:
            for address, old, new in changes:
                if old == new:
                    continue
                if read(address, len(old)) != old:
                    raise RuntimeError("游戏参数已发生变化，请稍后重试。")
                attempted.append((address, old, new))
                write(address, new)
            if any(read(address, len(new)) != new for address, _, new in changes) or tables() != initial:
                raise RuntimeError("游戏参数回读校验失败。")
        except Exception as error:
            try:
                if tables() != initial:
                    raise RuntimeError("游戏参数已重新加载。")
                for address, old, new in reversed(attempted):
                    if read(address, len(old)) != old:
                        write(address, old)
                    if read(address, len(old)) != old:
                        raise RuntimeError("恢复校验失败。")
            except Exception as recovery:
                raise RuntimeError(f"{error} 未能完全恢复游戏参数，请重启游戏。") from recovery
            raise
