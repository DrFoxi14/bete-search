#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-shaft-path-test.js
node integral/score-joint-reading-test.js
node integral/pen-port-path-stage.js
node integral/score-port-review-stage.js
node integral/pen-port-path-audit.js
node integral/score-port-review-audit.js
