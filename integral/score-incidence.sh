#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/score-equations-test.js
node integral/score-voices-test.js
node integral/score-system-stage.js --pen-incidence
node integral/score-system-audit.js --pen-incidence
node integral/score-fill-audit.js --pen-incidence
node integral/score-voices-stage.js --pen-incidence
node integral/score-voices-audit.js --pen-incidence
node integral/score-evidence-stage.js --pen-incidence
node integral/score-evidence-audit.js --pen-incidence
