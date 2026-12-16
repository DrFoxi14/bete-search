#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction
node integral/pen-lenses-stage.js
sh integral/score-incidence.sh --pen-lenses
node integral/pen-lenses-audit.js
node integral/pen-lenses-test.js
