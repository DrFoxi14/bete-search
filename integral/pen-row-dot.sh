#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-row-dot-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-row-dot-stage.js
sh integral/score-incidence.sh --pen-row-dot
node integral/score-shared-voices-stage.js --pen-row-dot
node integral/pen-ladder-audit.js --pen-row-dot
node integral/pen-mass-fill-audit.js --pen-row-dot
node integral/score-time-audit.js --pen-row-dot
node integral/pen-single-audit.js --pen-row-dot
node integral/pen-eighth-audit.js --pen-row-dot
