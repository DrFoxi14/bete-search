#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/score-row-rest-domain-test.js
node integral/pen-bar-link-test.js
node integral/pen-bar-chain-test.js
node integral/pen-gap-turn-test.js
node integral/pen-cross-sign-test.js
node integral/pen-shaft-end-test.js
node integral/pen-row-circuit-test.js
node integral/pen-interstaff-mark-test.js
node integral/pen-radial-mark-test.js
node integral/pen-row-stack-test.js
node integral/pen-row-bridge-rest-test.js
node integral/pen-cross-sign-stage.js
sh integral/score-incidence.sh --pen-cross-sign
node integral/score-shared-voices-stage.js --pen-cross-sign
node integral/score-time-audit.js --pen-cross-sign
node integral/score-ordered-stage.js --pen-cross-sign
node integral/pen-cross-sign-audit.js --pen-cross-sign
node integral/score-joint-reading-test.js
node integral/score-uniform-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-cross-sign --single-tracks --uniform
node integral/score-ink-reference-test.js
node integral/score-coexist-audit.js --pen-cross-sign --compare-ink
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-cross-sign
node integral/score-partial-audit.js --pen-cross-sign
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-cross-sign
node integral/score-note-context-audit.js --pen-cross-sign
node integral/score-gap-voices-test.js
node integral/score-gap-voices-stage.js --pen-cross-sign
node integral/score-gap-voices-audit.js --pen-cross-sign
