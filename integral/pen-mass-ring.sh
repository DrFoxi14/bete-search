#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-mass-ring-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-mass-ring-stage.js
sh integral/score-incidence.sh --pen-mass-ring
node integral/score-shared-voices-stage.js --pen-mass-ring
node integral/pen-ladder-audit.js --pen-mass-ring
node integral/pen-mass-ring-audit.js
node integral/score-time-audit.js --pen-mass-ring
node integral/pen-single-audit.js --pen-mass-ring
