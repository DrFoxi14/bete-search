#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction --competing
node integral/pen-scenes-test.js --junction --stress
node integral/pen-scenes-test.js --junction --wide
node integral/pen-flag-return-stage.js
sh integral/score-incidence.sh --pen-flag-return
node integral/pen-ladder-audit.js
node integral/pen-ladder-audit.js --pen-flag-return
node integral/pen-flag-return-audit.js
node integral/score-time-audit.js --pen-flag-return
