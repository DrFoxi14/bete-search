#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/continuity-test.js
node integral/pairs-test.js
node integral/pairs.js
node integral/score-continuity.js --pairs
node integral/review-continuity.js --pairs
