#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-chord-test.js
node integral/pen-chord-stage.js
sh integral/score-incidence.sh --pen-chord
node integral/pen-chord-audit.js
node integral/pen-chord-reference.js
