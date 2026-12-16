#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/score-row-rest-domain-test.js
node integral/pen-row-rest-domain-stage.js
sh integral/score-incidence.sh --pen-row-rest-domain
node integral/score-shared-voices-stage.js --pen-row-rest-domain
node integral/score-time-audit.js --pen-row-rest-domain
node integral/score-ordered-stage.js --pen-row-rest-domain
node integral/pen-row-rest-domain-audit.js --pen-row-rest-domain
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-row-rest-domain
node integral/score-ink-reference-test.js
node integral/score-coexist-audit.js --pen-row-rest-domain --compare-ink
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-row-rest-domain
node integral/score-partial-audit.js --pen-row-rest-domain
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-row-rest-domain
node integral/score-note-context-audit.js --pen-row-rest-domain
