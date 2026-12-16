#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/gap-fork-test.js --gap-mass
node integral/beam-transpose-test.js --gap-mass
node integral/gap-fork-stage.js --gap-mass
node integral/rhythm-test.js
node integral/rhythm-stage.js --gap-mass
node integral/gap-fork-audit.js --gap-mass
node integral/rhythm-audit.js --gap-mass
