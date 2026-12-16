#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-gap-return-stage.js
sh integral/score-incidence.sh --pen-gap-return
node integral/score-shared-voices-stage.js --pen-gap-return
node integral/score-time-audit.js --pen-gap-return
node integral/score-ordered-stage.js --pen-gap-return
node integral/pen-gap-return-audit.js
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-coexist-stage.js --pen-gap-return
node integral/score-coexist-audit.js --pen-gap-return
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-gap-return
node integral/score-partial-audit.js --pen-gap-return
