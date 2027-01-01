#!/bin/bash
# Updates the live site to GitHub's main. Started by a cron line on the server;
# does nothing when that commit is already deployed (marker file).
H=/home/dredgar
R=$H/repositories/dredgar
cd "$R" || exit 1
git fetch -q origin main || exit 1
TARGET=$(git rev-parse --short origin/main)
MARK=$H/deploy.done-$TARGET
[ -e "$MARK" ] && exit 0
exec 9>$H/deploy.lock
flock -n 9 || exit 0
touch "$MARK"
exec > $H/deploy.log 2>&1
date
echo "FROM $(git log --oneline -1)"
# A copy of the data file before anything changes.
umask 077
mkdir -p $H/data-before-deploy
find $H -name app-data.json -not -path '*/node_modules/*' -not -path '*/data-before-deploy/*' -not -path '*backup*' 2>/dev/null | while read -r f; do
  cp -p "$f" "$H/data-before-deploy/app-data-$TARGET-$(echo "$f" | md5sum | cut -c1-6).json" && echo "BACKUP_OK $f $(stat -c %s "$f")"
done
umask 022
git status --short | head -10
git diff --quiet || git stash push -m "server-local-before-$TARGET"
git merge --ff-only origin/main | tail -3
if [ "$(git rev-parse --short HEAD)" != "$TARGET" ]; then echo NOT_AT_TARGET; exit 1; fi
source $H/nodevenv/repositories/dredgar/22/bin/activate
export NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=1536" NEXT_TELEMETRY_DISABLED=1 UV_THREADPOOL_SIZE=2
ok=0
for i in 1 2; do
  if taskset -c 0,1 npx next build --webpack > $H/build.out 2>&1 && [ -f .next/BUILD_ID ]; then ok=1; break; fi
  tail -15 $H/build.out
done
echo "BUILD_OK=$ok"
if [ "$ok" = 1 ]; then
  mkdir -p tmp && touch tmp/restart.txt
  pkill -u dredgar -f lsnode || true
  sleep 5
  for p in / /book /blog /api/health; do curl -sS -o /dev/null -w "$p:%{http_code}\n" https://dredgar.am$p || true; done
fi
echo "DONE $TARGET"
date
