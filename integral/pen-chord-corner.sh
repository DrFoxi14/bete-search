#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-beam-path-test.js
node integral/pen-chord-corner-stage.js
sh integral/score-incidence.sh --pen-chord-corner
node integral/pen-shared-tip-audit.js --pen-chord-corner
node integral/pen-missing-audit.js --pen-chord-corner
