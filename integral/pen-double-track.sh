#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-double-track-stage.js
sh integral/score-incidence.sh --pen-double-track
node integral/score-shared-voices-stage.js --pen-double-track
node integral/pen-ladder-audit.js --pen-double-track
node integral/pen-double-track-audit.js
node integral/score-time-audit.js --pen-double-track
