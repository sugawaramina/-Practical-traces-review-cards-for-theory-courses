@echo off
chcp 65001 >nul
cd /d "%~dp0"

rem DSH 自带的 node 不在系统 PATH 里，这里补上；换成你自己装过 Node 的话可以删掉这两行
set "DSH_NODE=C:\Users\wangz\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin"
if exist "%DSH_NODE%\node.exe" set "PATH=%DSH_NODE%;%PATH%"

where node >nul 2>nul
if errorlevel 1 (
  echo 没找到 node。请安装 Node.js 20+ 后重试，或修改本文件里的 DSH_NODE 路径。
  pause
  exit /b 1
)

if not exist ".env.local" (
  echo 提示：没有 .env.local，识别接口会返回演示样例。
  echo 复制 .env.example 为 .env.local 并填入 OPENAI_API_KEY 即可接入真实识别。
  echo.
)

echo 正在启动 http://127.0.0.1:3000 ...
start "" http://127.0.0.1:3000

rem 有生产构建就直接用（快），没有才走 dev
if exist ".next\BUILD_ID" (
  node "C:\Users\wangz\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs" start
) else (
  node "C:\Users\wangz\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs" dev --port 3000
)
pause
