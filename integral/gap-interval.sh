#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/gap-fork-test.js --gap-interval
node integral/beam-transpose-test.js --gap-interval
node integral/gap-fork-stage.js --gap-interval
node integral/rhythm-test.js
node integral/rhythm-stage.js --gap-interval
node integral/gap-fork-audit.js --gap-interval
node integral/rhythm-audit.js --gap-interval
