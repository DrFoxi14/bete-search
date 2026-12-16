#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-ledger-ring-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-ledger-ring-stage.js
sh integral/score-incidence.sh --pen-ledger-ring
node integral/score-shared-voices-stage.js --pen-ledger-ring
node integral/pen-ladder-audit.js --pen-ledger-ring
node integral/pen-space-ring-audit.js --pen-ledger-ring
node integral/score-time-audit.js --pen-ledger-ring
