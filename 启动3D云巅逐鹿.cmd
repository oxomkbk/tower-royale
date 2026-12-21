@echo off
chcp 65001 >NUL
setlocal
cd /d "%~dp0" || exit /b 1
title Canglan - 3D

where node >NUL 2>NUL
if errorlevel 1 (
  echo [错误] 未找到 Node.js，请先安装 Node.js 20.19+：https://nodejs.org/
  pause
  exit /b 1
)
where npm >NUL 2>NUL
if errorlevel 1 (
  echo [错误] 未找到 npm，请重新安装 Node.js。
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo 首次启动：正在安装依赖...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络或使用 npm 镜像。
    pause
    exit /b 1
  )
)
if not exist "dist\index.html" (
  echo 正在构建游戏...
  call npm run build
  if errorlevel 1 (
    echo [错误] 构建失败。
    pause
    exit /b 1
  )
)

node -e "fetch('http://127.0.0.1:5191/',{signal:AbortSignal.timeout(1200)}).then(r=>r.text()).then(s=>{if(s!==require('node:fs').readFileSync('dist/index.html','utf8'))process.exitCode=1}).catch(()=>process.exitCode=1)"
if not errorlevel 1 (
  start "" "http://127.0.0.1:5191/#wild"
  exit /b 0
)

echo.
echo 游戏已启动：http://127.0.0.1:5191/#wild
echo 请保持此窗口开启；按 Ctrl+C 停止服务。
echo.
node node_modules\vite\bin\vite.js preview --host 127.0.0.1 --port 5191 --strictPort --open "/#wild"
if errorlevel 1 (
  echo.
  echo [提示] 如果提示端口被占用，请关闭旧的游戏窗口后重试。
  pause
)
