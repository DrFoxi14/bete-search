#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-mass-fill-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-mass-fill-stage.js
sh integral/score-incidence.sh --pen-mass-fill
node integral/score-shared-voices-stage.js --pen-mass-fill
node integral/pen-ladder-audit.js --pen-mass-fill
node integral/pen-mass-fill-audit.js
node integral/score-time-audit.js --pen-mass-fill
node integral/pen-single-audit.js --pen-mass-fill
