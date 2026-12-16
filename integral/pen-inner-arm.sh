#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-inner-arm-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-inner-arm-stage.js
sh integral/score-incidence.sh --pen-inner-arm
node integral/score-shared-voices-stage.js --pen-inner-arm
node integral/pen-ladder-audit.js --pen-inner-arm
node integral/pen-inner-arm-audit.js
node integral/score-time-audit.js --pen-inner-arm
