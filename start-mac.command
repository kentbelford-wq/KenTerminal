#!/bin/sh
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install || exit 1
npm run build || exit 1
(sleep 3; open http://localhost:3000) &
npm start
