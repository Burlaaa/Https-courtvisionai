#!/usr/bin/env bash
# Avvia CourtVision AI in locale: http://localhost:3000
set -e
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Serve Node.js 20 o superiore: https://nodejs.org"; exit 1; }
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || { echo "Node $(node -v) troppo vecchio: serve Node 20 o superiore."; exit 1; }

[ -d node_modules ] || { echo "Installo le dipendenze..."; npm ci; }
[ -d .next ] || { echo "Compilo il sito..."; npm run build; }

echo "CourtVision AI su http://localhost:3000 (Ctrl+C per fermarlo)"
( sleep 3; command -v open >/dev/null && open http://localhost:3000 || true ) &
exec npm start
