#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-space-ring-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-space-ring-stage.js
sh integral/score-incidence.sh --pen-space-ring
node integral/score-shared-voices-stage.js --pen-space-ring
node integral/pen-ladder-audit.js --pen-space-ring
node integral/pen-space-ring-audit.js
node integral/score-time-audit.js --pen-space-ring
