#!/bin/bash
# Read-only check of the live server: running app processes and the data files
# (counts, ids, dates and statuses only; no names, phones or secrets).
H=/home/dredgar
OUT=$H/diagnose.log
[ "$(stat -c %s $OUT 2>/dev/null || echo 0)" -gt 200000 ] && : > $OUT
source $H/nodevenv/repositories/dredgar/22/bin/activate
{
  echo "=== $(date)"
  for pid in $(pgrep -u dredgar -f 'lsnode|next|node ' ); do
    echo "PROC $pid start=$(ps -o lstart= -p $pid) cwd=$(readlink /proc/$pid/cwd) storage=$(tr '\0' '\n' < /proc/$pid/environ 2>/dev/null | grep '^STORAGE_DIR=') cmd=$(ps -o args= -p $pid | cut -c1-90)"
  done
  find $H -name '*app-data*.json*' -not -path '*/node_modules/*' -newermt '2027-01-01 12:00' 2>/dev/null | while read -r f; do
    node -e '
      const fs=require("fs"),f=process.argv[1];
      let d; try { d=JSON.parse(fs.readFileSync(f,"utf8")); } catch { console.log("FILE",f,"(not plain JSON)",fs.statSync(f).mtime.toISOString()); process.exit(); }
      const b=d.bookings||[], n="2027-01-01T10:42";
      console.log("FILE",f,fs.statSync(f).mtime.toISOString(),"bookings="+b.length,"clients="+(d.clients||[]).length,"queue="+(d.smsQueue||[]).length);
      for(const x of b.filter(x=>x.createdAt>n&&!/bumpix/.test(x.id))) console.log("  BOOKING",x.id,x.status,x.date,x.startTime,"created",x.createdAt);
      for(const x of (d.smsQueue||[]).filter(x=>x.createdAt>n)) console.log("  SMS",x.type,x.status,x.createdAt,x.bookingId||"");
    ' "$f"
  done
} >> $OUT 2>&1
