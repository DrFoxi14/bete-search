#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/partition-test.js
node integral/rhythm-test.js
node integral/partition-stage.js --staff-loop
node integral/mass-test.js
node integral/partition-audit.js --staff-loop
node integral/mass-stage.js
node integral/mass-audit.js
for stage in staff-loop mass
do
	node integral/rhythm-stage.js "--$stage"
	node integral/rhythm-audit.js "--$stage"
done
