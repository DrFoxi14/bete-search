#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/score-equations-test.js
node integral/score-system-stage.js
node integral/score-system-audit.js
node integral/score-fill-audit.js
