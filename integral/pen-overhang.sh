#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-overhang-test.js
node integral/pen-overhang-stage.js
sh integral/score-incidence.sh --pen-overhang
node integral/pen-overhang-audit.js
