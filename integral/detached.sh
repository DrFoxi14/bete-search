#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/continuity-test.js
node integral/pairs-test.js
node integral/loops-test.js
node integral/detached-test.js
node integral/loop-stage.js --detached
node integral/score-continuity.js --detached
node integral/review-detached.js
