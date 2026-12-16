#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-open-cell-stage.js
sh integral/score-incidence.sh --pen-open-cell
node integral/pen-ladder-audit.js --pen-open-cell --chord
node integral/pen-ladder-audit.js --pen-open-cell
node integral/pen-tip-carrier-audit.js --pen-open-cell
node integral/score-time-audit.js --pen-open-cell
