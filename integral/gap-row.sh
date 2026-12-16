#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/gap-fork-test.js --gap-row
node integral/beam-transpose-test.js --gap-row
node integral/gap-fork-stage.js --gap-row
node integral/rhythm-test.js
node integral/rhythm-stage.js --gap-row
node integral/gap-fork-audit.js --gap-row
node integral/rhythm-audit.js --gap-row
