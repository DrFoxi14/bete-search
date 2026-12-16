#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction
node integral/pen-fragment-stage.js
sh integral/score-incidence.sh --pen-fragment
node integral/pen-fragment-audit.js
