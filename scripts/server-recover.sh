#!/bin/bash
# Started every minute by a temporary cron line; only one copy works at a time.
H=/home/dredgar
mkdir -p $H/recover && chmod 700 $H/recover
exec 9>$H/recover/lock
flock -n 9 || exit 0
[ -e $H/recover/stop ] && exit 0
source $H/nodevenv/repositories/dredgar/22/bin/activate
cd $H/recover
umask 077
{ node $H/recover-data.mjs report; node $H/recover-data.mjs collect 25; } >> $H/recover.log 2>&1
