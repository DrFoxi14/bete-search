#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --ownership
node integral/pen-scenes-test.js --ownership --stress
node integral/pen-review.js
node integral/pen-v1.js
node integral/pen-v1-audit.js
node integral/pen-ownership-stage.js
node integral/pen-v1-audit.js --ownership
node integral/pen-ownership-audit.js
