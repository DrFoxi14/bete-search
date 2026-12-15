#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sh integral/groups.sh
node integral/anchors-test.js
node integral/group-stage.js --anchors
node integral/score-continuity.js --anchors
node integral/review-groups.js --anchors
