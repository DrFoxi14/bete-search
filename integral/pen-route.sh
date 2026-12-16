#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --route
node integral/pen-scenes-test.js --route --stress
node integral/pen-route-test.js
node integral/pen-route-stage.js
node integral/pen-v1-audit.js --route
node integral/pen-route-audit.js
