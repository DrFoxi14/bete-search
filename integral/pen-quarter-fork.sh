#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-quarter-fork-stage.js
sh integral/score-incidence.sh --pen-quarter-fork
node integral/score-shared-voices-stage.js --pen-quarter-fork
node integral/pen-ladder-audit.js --pen-quarter-fork
node integral/score-time-audit.js --pen-quarter-fork
node integral/pen-single-audit.js --pen-quarter-fork
node integral/pen-eighth-audit.js --pen-quarter-fork
node integral/score-ordered-test.js
node integral/score-ordered-stage.js --pen-quarter-fork
node integral/score-joint-reading-test.js
node integral/score-joint-reading-stage.js --pen-quarter-fork
node integral/pen-group-review-audit.js --pen-quarter-fork
node integral/score-time-support-audit.js --pen-quarter-fork
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-quarter-fork
node integral/score-note-context-audit.js --pen-quarter-fork
