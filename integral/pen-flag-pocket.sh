#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-pocket-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-pocket-stage.js
sh integral/score-incidence.sh --pen-flag-pocket
node integral/score-shared-voices-stage.js --pen-flag-pocket
node integral/pen-ladder-audit.js --pen-flag-pocket
node integral/pen-mass-fill-audit.js --pen-flag-pocket
node integral/score-time-audit.js --pen-flag-pocket
node integral/pen-single-audit.js --pen-flag-pocket
node integral/pen-eighth-audit.js --pen-flag-pocket
