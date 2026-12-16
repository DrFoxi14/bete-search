#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-reversal-test.js
node integral/pen-reversal-stage.js
sh integral/score-incidence.sh --pen-reversal
node integral/pen-reversal-audit.js
