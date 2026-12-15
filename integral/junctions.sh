#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/continuity-test.js
node integral/pairs-test.js
node integral/loops-test.js
node integral/detached-test.js
node integral/junctions-test.js
node integral/loop-stage.js --junctions
node integral/score-continuity.js --junctions
node integral/review-detached.js --junctions
