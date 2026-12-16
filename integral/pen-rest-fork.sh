#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-rest-fork-stage.js
sh integral/score-incidence.sh --pen-rest-fork
node integral/score-shared-voices-stage.js --pen-rest-fork
node integral/score-time-audit.js --pen-rest-fork
node integral/score-ordered-stage.js --pen-rest-fork
node integral/pen-rest-fork-audit.js --pen-rest-fork
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-rest-fork
node integral/score-coexist-audit.js --pen-rest-fork
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-rest-fork
node integral/score-partial-audit.js --pen-rest-fork
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-rest-fork
node integral/score-note-context-audit.js --pen-rest-fork
