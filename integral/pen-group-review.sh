#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-group-review-stage.js
sh integral/score-incidence.sh --pen-group-review
node integral/score-shared-voices-stage.js --pen-group-review
node integral/pen-ladder-audit.js --pen-group-review
node integral/score-time-audit.js --pen-group-review
node integral/pen-single-audit.js --pen-group-review
node integral/pen-eighth-audit.js --pen-group-review
node integral/score-ordered-test.js
node integral/score-ordered-stage.js --pen-group-review
node integral/score-joint-reading-test.js
node integral/score-joint-reading-stage.js --pen-group-review
node integral/pen-group-review-audit.js --pen-group-review
node integral/score-time-support-audit.js --pen-group-review
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-group-review
node integral/score-note-context-audit.js --pen-group-review
