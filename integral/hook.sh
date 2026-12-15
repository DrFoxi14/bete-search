#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/hook-stage.js
node integral/hook-test.js
node integral/hook-stage.js --pair
node integral/rhythm-test.js
for stage in hook pair
do
	node integral/hook-audit.js "--$stage"
	node integral/rhythm-stage.js "--$stage"
	node integral/rhythm-audit.js "--$stage"
done
