#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-beam-end-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-beam-end-stage.js
sh integral/score-incidence.sh --pen-beam-end
node integral/score-shared-voices-stage.js --pen-beam-end
node integral/pen-ladder-audit.js --pen-beam-end
node integral/score-time-audit.js --pen-beam-end
node integral/pen-single-audit.js --pen-beam-end
node integral/pen-eighth-audit.js --pen-beam-end
node integral/score-ordered-test.js
node integral/score-ordered-stage.js --pen-beam-end
node integral/pen-beam-end-audit.js --pen-beam-end
node integral/score-time-support-audit.js --pen-beam-end
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-beam-end
node integral/score-note-context-audit.js --pen-beam-end
