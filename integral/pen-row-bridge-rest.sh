#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/score-row-rest-domain-test.js
node integral/pen-bar-link-test.js
node integral/pen-shaft-end-test.js
node integral/pen-row-circuit-test.js
node integral/pen-interstaff-mark-test.js
node integral/pen-radial-mark-test.js
node integral/pen-row-stack-test.js
node integral/pen-row-bridge-rest-test.js
node integral/pen-row-bridge-rest-stage.js
sh integral/score-incidence.sh --pen-row-bridge-rest
node integral/score-shared-voices-stage.js --pen-row-bridge-rest
node integral/score-time-audit.js --pen-row-bridge-rest
node integral/score-ordered-stage.js --pen-row-bridge-rest
node integral/pen-row-bridge-rest-audit.js --pen-row-bridge-rest
node integral/score-joint-reading-test.js
node integral/score-uniform-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-row-bridge-rest --single-tracks --uniform
node integral/score-ink-reference-test.js
node integral/score-coexist-audit.js --pen-row-bridge-rest --compare-ink
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-row-bridge-rest
node integral/score-partial-audit.js --pen-row-bridge-rest
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-row-bridge-rest
node integral/score-note-context-audit.js --pen-row-bridge-rest
