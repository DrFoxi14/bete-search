#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-incidence-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-flag-incidence-stage.js
sh integral/score-incidence.sh --pen-flag-incidence
node integral/score-shared-voices-stage.js --pen-flag-incidence
node integral/pen-ladder-audit.js --pen-flag-incidence
node integral/pen-flag-incidence-audit.js
node integral/score-time-audit.js --pen-flag-incidence
