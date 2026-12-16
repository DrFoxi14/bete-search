#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-open-test.js
node integral/pen-open-stage.js
sh integral/score-incidence.sh --pen-open
node integral/pen-open-audit.js
