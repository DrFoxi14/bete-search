#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/score-shared-voices-test.js
node integral/pen-shared-voices-stage.js
sh integral/score-incidence.sh --pen-shared-voices
node integral/score-shared-voices-stage.js
node integral/pen-shared-voices-audit.js
node integral/score-time-audit.js --pen-shared-voices
