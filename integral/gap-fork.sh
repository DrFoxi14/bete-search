#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/gap-fork-test.js --gap-fork
node integral/beam-transpose-test.js --gap-fork
node integral/gap-fork-stage.js --gap-fork
node integral/rhythm-test.js
node integral/rhythm-stage.js --gap-fork
node integral/gap-fork-audit.js --gap-fork
node integral/rhythm-audit.js --gap-fork
