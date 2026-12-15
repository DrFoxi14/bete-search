#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sh integral/anchors.sh
node integral/term-test.js
node integral/term-stage.js
node integral/score-continuity.js --term
node integral/review-groups.js --term
