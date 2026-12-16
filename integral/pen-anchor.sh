#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-anchor-stage.js
sh integral/score-incidence.sh --pen-anchor
node integral/pen-anchor-audit.js
