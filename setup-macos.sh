#!/bin/bash
# Sets up the site and the optional local server. No API keys needed.
set -e
cd "$(dirname "$0")"

(cd aurora_frontend && pnpm install)

cd aurora_backend
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

echo "Site:   cd aurora_frontend && pnpm dev"
echo "Server: cd aurora_backend && .venv/bin/python main.py"
