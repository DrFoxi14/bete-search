#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/continuity-test.js
node integral/continuity.js
node integral/score-continuity.js
node integral/review-continuity.js
