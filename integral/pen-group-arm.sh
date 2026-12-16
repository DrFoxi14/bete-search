#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-group-arm-stage.js
sh integral/score-incidence.sh --pen-group-arm
node integral/score-shared-voices-stage.js --pen-group-arm
node integral/score-time-audit.js --pen-group-arm
node integral/score-ordered-stage.js --pen-group-arm
node integral/pen-gap-return-audit.js --pen-group-arm
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-coexist-stage.js --pen-group-arm
node integral/score-coexist-audit.js --pen-group-arm
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-group-arm
node integral/score-partial-audit.js --pen-group-arm
