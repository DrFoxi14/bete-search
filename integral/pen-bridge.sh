#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-bridge-test.js
node integral/score-bridges-stage.js --pen-incidence
node integral/score-bridges-audit.js --pen-incidence
node integral/pen-bridge-stage.js
sh integral/score-incidence.sh --pen-bridge
node integral/pen-bridge-audit.js
