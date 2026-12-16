#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-row-arc-stage.js
sh integral/score-incidence.sh --pen-row-arc
node integral/score-shared-voices-stage.js --pen-row-arc
node integral/score-time-audit.js --pen-row-arc
node integral/score-ordered-stage.js --pen-row-arc
node integral/pen-row-arc-audit.js
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-coexist-stage.js --pen-row-arc
node integral/score-coexist-audit.js --pen-row-arc
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-row-arc
node integral/score-partial-audit.js --pen-row-arc
