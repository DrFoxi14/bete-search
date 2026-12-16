#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --continuity
node integral/pen-scenes-test.js --continuity --stress
node integral/pen-v1.js
node integral/pen-ownership-stage.js
node integral/pen-v1-audit.js --ownership
node integral/pen-continuity-stage.js
node integral/pen-v1-audit.js --continuity
node integral/pen-continuity-audit.js
