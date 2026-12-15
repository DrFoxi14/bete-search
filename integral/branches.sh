#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rhythm-test.js
for stage in branches shaft
do
	node integral/branches-test.js "--$stage"
	node integral/branches-stage.js "--$stage"
	node integral/carrier-audit.js "--$stage"
	node integral/rhythm-stage.js "--$stage"
	node integral/rhythm-audit.js "--$stage"
done
