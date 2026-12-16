#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/score-rest-choice-test.js
node integral/pen-scenes-test.js --junction --competing
node integral/pen-rest-walk-stage.js
sh integral/score-incidence.sh --pen-rest-walk
node integral/pen-rest-walk-audit.js
node integral/score-quarter-audit.js
