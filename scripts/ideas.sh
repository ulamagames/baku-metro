#!/usr/bin/env bash
# Print the ideas players sent from the title screen, newest last.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env.deploy ] && . ./.env.deploy
ssh -i "${DEPLOY_KEY:?set DEPLOY_KEY}" "${DEPLOY_HOST:?set DEPLOY_HOST}" 'cat /var/lib/metro-live/ideas.jsonl 2>/dev/null' |
  python3 -c 'import sys,json
for l in sys.stdin:
  try: d=json.loads(l)
  except Exception: continue
  print(d["at"][:16].replace("T"," "), "·", d.get("contact") or "anonymous"); print("  ", d["text"].replace("\n","\n   ")); print()'
