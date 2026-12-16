#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-incidence-stage.js
node integral/pen-staff-audit.js --pen-incidence
sh integral/score-incidence.sh
