#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/continuity-test.js
node integral/pairs-test.js
node integral/loops-test.js
node integral/loop-stage.js
node integral/score-continuity.js --loops
node integral/review-continuity.js --loops
