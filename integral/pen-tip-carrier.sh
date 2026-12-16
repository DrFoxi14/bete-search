#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-tip-carrier-stage.js
sh integral/score-incidence.sh --pen-tip-carrier
node integral/pen-ladder-audit.js --pen-flag-fork
node integral/pen-ladder-audit.js --pen-tip-carrier
node integral/pen-tip-carrier-audit.js
node integral/score-time-audit.js --pen-tip-carrier
