#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
jobs=4
pids=''
for part in 1 2 3 4; do
	node integral/page-engine-audit.js --png --shard="$part/$jobs" &
	pids="$pids $!"
done
status=0
for pid in $pids; do
	wait "$pid" || status=1
done
exit "$status"
