#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
echo 'Открой http://127.0.0.1:8766/'
exec .venv/bin/python server.py "$@"
