#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-triangle-stage.js
sh integral/score-incidence.sh --pen-flag-triangle
node integral/score-shared-voices-stage.js --pen-flag-triangle
node integral/score-time-audit.js --pen-flag-triangle
node integral/score-ordered-stage.js --pen-flag-triangle
node integral/pen-flag-triangle-audit.js
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-coexist-stage.js --pen-flag-triangle
node integral/score-coexist-audit.js --pen-flag-triangle
