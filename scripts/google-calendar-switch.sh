#!/bin/bash
# Temporary cron helper around google-calendar-switch.mjs; restarts the site after the switch.
H=/home/dredgar
R=$H/repositories/dredgar
exec 9>$H/calendar-switch.lock
flock -n 9 || exit 0
source $H/nodevenv/repositories/dredgar/22/bin/activate
cd "$R" || exit 1
node scripts/google-calendar-switch.mjs "$1" "$R" > $H/calendar-switch.log 2>&1
if [ $? = 0 ]; then
  mkdir -p tmp && touch tmp/restart.txt
  pkill -u dredgar -f lsnode || true
  sleep 5
  curl -sS -o /dev/null -w "site:%{http_code}\n" https://dredgar.am/api/health >> $H/calendar-switch.log
  cp $H/calendar-switch.log $H/calendar-switched.log
fi
