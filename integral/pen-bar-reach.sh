#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-bar-reach-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-bar-reach-stage.js
sh integral/score-incidence.sh --pen-bar-reach
node integral/score-shared-voices-stage.js --pen-bar-reach
node integral/pen-ladder-audit.js --pen-bar-reach
node integral/score-time-audit.js --pen-bar-reach
node integral/pen-single-audit.js --pen-bar-reach
node integral/pen-eighth-audit.js --pen-bar-reach
node integral/pen-bar-reach-audit.js
node integral/score-time-support-audit.js --pen-bar-reach
