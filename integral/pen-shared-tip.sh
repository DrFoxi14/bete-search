#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-shared-tip-stage.js
sh integral/score-incidence.sh --pen-shared-tip
node integral/pen-shared-tip-audit.js
