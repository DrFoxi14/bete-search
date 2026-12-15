#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sh integral/cross.sh
node integral/cross-stage.js --staff-cycle
node integral/score-continuity.js --staff-cycle
node integral/review-groups.js --staff-cycle
node integral/incidence-test.js
node integral/incidence-stage.js
node integral/score-continuity.js --incidence
node integral/review-groups.js --incidence
