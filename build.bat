@echo off
cd /d "%~dp0"

echo === RelicPicker - Build ===
echo.

:: Clean old builds
:: if exist dist rmdir /s /q dist
:: if exist build rmdir /s /q build

:: Build Vue frontend
pushd frontend
call npm ci
if %ERRORLEVEL% NEQ 0 goto :frontend_failed
call npm run build
if %ERRORLEVEL% NEQ 0 goto :frontend_failed
popd

:: Build
pyinstaller --noconfirm --onefile --windowed ^
  --name "RelicPicker" ^
  --add-data "static/dist;static/dist" ^
  --add-data "data;data" ^
  --add-data "names.json;." ^
  main.py

if %ERRORLEVEL% NEQ 0 (
  echo.
  echo === Build FAILED ===
  pause
  exit /b 1
)

goto :build_done

:frontend_failed
popd
echo.
echo === Frontend build FAILED ===
pause
exit /b 1

:build_done

echo.
echo === Build OK ===
echo dist\RelicPicker.exe
pause
