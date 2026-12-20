#!/usr/bin/env bash
# Build the committed HEAD and publish it to metro.ulamagames.org as a new
# release (atomic symlink switch, last five releases kept).
set -euo pipefail
cd "$(dirname "$0")/.."
# Server and key come from the environment (e.g. a local .env.deploy, not in git):
#   DEPLOY_HOST=user@host DEPLOY_KEY=~/.ssh/key DEPLOY_DIR=/var/www/site
[ -f .env.deploy ] && . ./.env.deploy
KEY=${DEPLOY_KEY:?set DEPLOY_KEY}
HOST=${DEPLOY_HOST:?set DEPLOY_HOST}
DIR=${DEPLOY_DIR:-/var/www/metro.ulamagames.org}
REL=$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)
WT=../baku-build
rm -rf "$WT"; git worktree add -q --detach "$WT" HEAD
trap 'git worktree remove --force "$WT" 2>/dev/null || true' EXIT
ln -s "$PWD/node_modules" "$WT/node_modules"
cp public/*.bin "$WT/public/" 2>/dev/null || true
# Passenger models live only in the local checkout.
cp public/mosaics/Xaliq*.glb public/mosaics/npc-* "$WT/public/mosaics/" 2>/dev/null || true
(cd "$WT" && npx vite build --outDir .build --emptyOutDir >/dev/null && node scripts/obfuscate.mjs .build >/dev/null)
ssh -i $KEY $HOST "mkdir -p $DIR/releases/$REL && cp -al $DIR/current/. $DIR/releases/$REL/ 2>/dev/null || true"
rsync -az --delete -e "ssh -i $KEY" "$WT/.build/" "$HOST:$DIR/releases/$REL/"
ssh -i $KEY $HOST "chmod -R a+rX $DIR/releases/$REL && ln -sfn $DIR/releases/$REL $DIR/current.tmp && mv -T $DIR/current.tmp $DIR/current && ls -1dt $DIR/releases/* | tail -n +6 | xargs -r rm -rf && systemctl reload nginx"
echo "released $REL"
