#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-beam-ring-test.js
node integral/pen-beam-ring-stage.js
sh integral/score-incidence.sh --pen-beam-ring
node integral/pen-beam-ring-audit.js
node integral/score-time-audit.js --pen-beam-ring
