#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-row-events-stage.js
sh integral/score-incidence.sh --pen-row-events
node integral/score-shared-voices-stage.js --pen-row-events
node integral/pen-ladder-audit.js --pen-row-events
node integral/score-time-audit.js --pen-row-events
node integral/pen-single-audit.js --pen-row-events
node integral/pen-eighth-audit.js --pen-row-events
node integral/score-ordered-test.js
node integral/score-ordered-stage.js --pen-row-events
node integral/pen-row-events-audit.js --pen-row-events
node integral/score-time-support-audit.js --pen-row-events
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-row-events
node integral/score-note-context-audit.js --pen-row-events
