#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction --competing
node integral/pen-common-stage.js
sh integral/score-incidence.sh --pen-common
node integral/pen-common-audit.js
