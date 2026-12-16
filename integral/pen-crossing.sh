#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-crossing-stage.js
sh integral/score-incidence.sh --pen-crossing
node integral/pen-span-audit.js --pen-crossing
