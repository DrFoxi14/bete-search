#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/score-row-rest-domain-test.js
node integral/pen-bar-link-test.js
node integral/pen-shaft-end-test.js
node integral/pen-shaft-end-stage.js
sh integral/score-incidence.sh --pen-shaft-end
node integral/score-shared-voices-stage.js --pen-shaft-end
node integral/score-time-audit.js --pen-shaft-end
node integral/score-ordered-stage.js --pen-shaft-end
node integral/pen-shaft-end-audit.js --pen-shaft-end
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-shaft-end
node integral/score-ink-reference-test.js
node integral/score-coexist-audit.js --pen-shaft-end --compare-ink
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-shaft-end
node integral/score-partial-audit.js --pen-shaft-end
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-shaft-end
node integral/score-note-context-audit.js --pen-shaft-end
