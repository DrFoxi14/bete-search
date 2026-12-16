#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-row-ownership-stage.js
sh integral/score-incidence.sh --pen-row-ownership
node integral/score-shared-voices-stage.js --pen-row-ownership
node integral/score-time-audit.js --pen-row-ownership
node integral/score-ordered-stage.js --pen-row-ownership
node integral/pen-gap-return-audit.js --pen-row-ownership
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-row-ownership
node integral/score-coexist-audit.js --pen-row-ownership
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-row-ownership
node integral/score-partial-audit.js --pen-row-ownership
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-row-ownership
node integral/score-note-context-audit.js --pen-row-ownership
