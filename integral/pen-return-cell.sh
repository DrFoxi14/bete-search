#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction --competing
node integral/pen-return-cell-stage.js
sh integral/score-incidence.sh --pen-return-cell
node integral/pen-common-audit.js --pen-return-cell
