#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-rim-shaft-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-rim-shaft-stage.js
sh integral/score-incidence.sh --pen-rim-shaft
node integral/score-shared-voices-stage.js --pen-rim-shaft
node integral/pen-ladder-audit.js --pen-rim-shaft
node integral/pen-mass-fill-audit.js --pen-rim-shaft
node integral/score-time-audit.js --pen-rim-shaft
node integral/pen-single-audit.js --pen-rim-shaft
