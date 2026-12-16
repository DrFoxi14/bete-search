#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-bar-choice-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-bar-choice-stage.js
sh integral/score-incidence.sh --pen-bar-choice
node integral/score-shared-voices-stage.js --pen-bar-choice
node integral/pen-ladder-audit.js --pen-bar-choice
node integral/pen-bar-choice-audit.js
node integral/score-time-audit.js --pen-bar-choice
