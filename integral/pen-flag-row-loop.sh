#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-row-loop-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-row-loop-stage.js
sh integral/score-incidence.sh --pen-flag-row-loop
node integral/score-shared-voices-stage.js --pen-flag-row-loop
node integral/pen-ladder-audit.js --pen-flag-row-loop
node integral/pen-flag-chain-audit.js --pen-flag-row-loop
node integral/score-time-audit.js --pen-flag-row-loop
node integral/pen-single-audit.js --pen-flag-row-loop
node integral/pen-eighth-audit.js --pen-flag-row-loop
