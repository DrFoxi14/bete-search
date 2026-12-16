#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-chain-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-chain-stage.js
sh integral/score-incidence.sh --pen-flag-chain
node integral/score-shared-voices-stage.js --pen-flag-chain
node integral/pen-ladder-audit.js --pen-flag-chain
node integral/pen-flag-chain-audit.js --pen-flag-chain
node integral/score-time-audit.js --pen-flag-chain
node integral/pen-single-audit.js --pen-flag-chain
node integral/pen-eighth-audit.js --pen-flag-chain
