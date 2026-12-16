#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction
node integral/pen-scenes-test.js --junction --stress
node integral/pen-scenes-test.js --junction --wide
node integral/pen-route-test.js --junction
node integral/pen-junction-stage.js
node integral/pen-v1-audit.js --junction
node integral/pen-span-stage.js
sh integral/score-incidence.sh --pen-span
node integral/pen-span-audit.js
