#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sh integral/term.sh
node integral/cross-test.js
node integral/cross-stage.js
node integral/score-continuity.js --cross
node integral/review-groups.js --cross
