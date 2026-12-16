#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js
node integral/pen-review.js
node integral/pen-v1.js
node integral/pen-v1-audit.js
