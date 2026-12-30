#!/bin/sh
cd "$(dirname "$0")" || exit 1
if [ ! -f ../../shared/engine-shell.js ]; then
 echo "请先将 works/B-04 放到格物工坊正式总工程目录内。"
 read -r wait_key
 exit 1
fi
PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
node start.mjs || read -r wait_key
