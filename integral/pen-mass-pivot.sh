#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-mass-pivot-stage.js
sh integral/score-incidence.sh --pen-mass-pivot
node integral/pen-ladder-audit.js --pen-mass-pivot
node integral/pen-ladder-audit.js --pen-mass-pivot --chord
node integral/pen-mass-pivot-audit.js
node integral/score-time-audit.js --pen-mass-pivot
