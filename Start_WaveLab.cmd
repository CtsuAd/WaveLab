@echo off
setlocal
cd /d "%~dp0"
set "PY=.venv\Scripts\python.exe"
if exist "%PY%" goto deps
echo Creating WaveLab environment...
where py >nul 2>nul
if errorlevel 1 goto defaultpy
py -3.12 -m venv .venv 2>nul
if not errorlevel 1 goto deps
py -3 -m venv .venv
if not errorlevel 1 goto deps
:defaultpy
python -m venv .venv
if errorlevel 1 goto failed
:deps
"%PY%" -c "import fastapi,uvicorn,numpy,scipy,matplotlib,pytest,httpx" 2>nul
if not errorlevel 1 goto ready
"%PY%" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto failed
:ready
"%PY%" launch.py %*
if errorlevel 1 goto failed
exit /b 0
:failed
echo WaveLab could not start. Check Python 3.12-3.14 and first-run network access.
if not "%~1"=="--check" pause
exit /b 1
