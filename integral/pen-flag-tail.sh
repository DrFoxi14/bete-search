#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-tail-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-tail-stage.js
sh integral/score-incidence.sh --pen-flag-tail
node integral/score-shared-voices-stage.js --pen-flag-tail
node integral/pen-ladder-audit.js --pen-flag-tail
node integral/pen-flag-return-audit.js --pen-flag-tail
node integral/score-time-audit.js --pen-flag-tail
