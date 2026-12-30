#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then
  echo '请先安装 Node.js 22 或更新版本。'
  exit 1
fi
(sleep 2; open http://127.0.0.1:8111/works/M-03/live.html) &
exec node serve.mjs
