#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-turn-test.js
node integral/pen-hook-test.js
node integral/score-rest-choice-test.js
node integral/pen-turn-stage.js
sh integral/score-incidence.sh --pen-turn
node integral/pen-turn-audit.js
