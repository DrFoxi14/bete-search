#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flag-row-cycle-test.js --flag-row-cycle
node integral/beam-transpose-test.js --flag-row-cycle
node integral/flag-row-cycle-stage.js --flag-row-cycle
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-row-cycle
node integral/flag-row-cycle-audit.js --flag-row-cycle
node integral/rhythm-audit.js --flag-row-cycle
