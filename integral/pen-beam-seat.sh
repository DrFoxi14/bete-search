#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-beam-seat-stage.js
sh integral/score-incidence.sh --pen-beam-seat
node integral/score-shared-voices-stage.js --pen-beam-seat
node integral/score-time-audit.js --pen-beam-seat
node integral/score-ordered-stage.js --pen-beam-seat
node integral/pen-gap-return-audit.js --pen-beam-seat
node integral/score-joint-reading-test.js
node integral/score-coexist-test.js
node integral/score-flag-choice-test.js
node integral/score-coexist-stage.js --pen-beam-seat
node integral/score-coexist-audit.js --pen-beam-seat
node integral/score-partial-test.js
node integral/score-partial-stage.js --pen-beam-seat
node integral/score-partial-audit.js --pen-beam-seat
