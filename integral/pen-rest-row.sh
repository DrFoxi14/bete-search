#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-rest-row-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-rest-row-stage.js
sh integral/score-incidence.sh --pen-rest-row
node integral/score-shared-voices-stage.js --pen-rest-row
node integral/pen-ladder-audit.js --pen-rest-row
node integral/score-time-audit.js --pen-rest-row
node integral/pen-single-audit.js --pen-rest-row
node integral/pen-eighth-audit.js --pen-rest-row
node integral/pen-rest-row-audit.js
node integral/score-time-support-audit.js --pen-rest-row
