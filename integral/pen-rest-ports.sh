#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction --competing
node integral/pen-rest-ports-stage.js
sh integral/score-incidence.sh --pen-rest-ports
node integral/pen-turn-audit.js --pen-rest-ports
