#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-run-test.js
node integral/pen-flag-run-stage.js
sh integral/score-incidence.sh --pen-flag-run
node integral/pen-flag-run-audit.js
