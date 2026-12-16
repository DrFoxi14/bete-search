#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-beam-rungs-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-beam-rungs-stage.js
sh integral/score-incidence.sh --pen-beam-rungs
node integral/score-shared-voices-stage.js --pen-beam-rungs
node integral/pen-ladder-audit.js --pen-beam-rungs
node integral/pen-inner-arm-audit.js --pen-beam-rungs
node integral/score-time-audit.js --pen-beam-rungs
