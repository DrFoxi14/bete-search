#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-flag-fork-stage.js
sh integral/score-incidence.sh --pen-flag-fork
node integral/pen-ladder-audit.js --pen-flag-return
node integral/pen-ladder-audit.js --pen-flag-fork
node integral/pen-flag-return-audit.js --pen-flag-fork
node integral/score-time-audit.js --pen-flag-fork
