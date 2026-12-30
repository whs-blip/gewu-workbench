#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.fnm/current/bin"
if ! command -v node >/dev/null 2>&1; then
  for d in "$HOME"/.nvm/versions/node/*/bin; do
    [ -x "$d/node" ] && PATH="$d:$PATH"
  done
  export PATH
fi
if ! command -v node >/dev/null 2>&1; then
  echo '需要 Node.js 20 以上版本。安装后请重新打开。'
  read -r answer
  exit 1
fi
if curl -fsS http://127.0.0.1:4173/portal/ >/dev/null 2>&1; then
  echo '格物工坊本机服务已在 http://127.0.0.1:4173/portal/ 运行，正在打开浏览器…'
  open "http://127.0.0.1:4173/portal/"
  exit 0
fi
node serve.mjs --open
