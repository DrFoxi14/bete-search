#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-island-test.js
node integral/pen-flag-run-test.js
node integral/pen-overhang-test.js
node integral/pen-island-stage.js
sh integral/score-incidence.sh --pen-island
node integral/pen-island-audit.js
