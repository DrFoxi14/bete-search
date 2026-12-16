#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-pair-stage.js
sh integral/score-incidence.sh --pen-flag-pair
node integral/score-shared-voices-stage.js --pen-flag-pair
node integral/pen-ladder-audit.js --pen-flag-pair
node integral/score-time-audit.js --pen-flag-pair
node integral/pen-single-audit.js --pen-flag-pair
node integral/pen-eighth-audit.js --pen-flag-pair
node integral/score-ordered-test.js
node integral/score-ordered-stage.js --pen-flag-pair
node integral/pen-flag-pair-audit.js --pen-flag-pair
node integral/score-time-support-audit.js --pen-flag-pair
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-flag-pair
node integral/score-note-context-audit.js --pen-flag-pair
