#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/continuity-test.js
node integral/pairs-test.js
node integral/loops-test.js
node integral/detached-test.js
node integral/junctions-test.js
node integral/groups-test.js
node integral/group-stage.js
node integral/score-continuity.js --groups
node integral/review-groups.js
