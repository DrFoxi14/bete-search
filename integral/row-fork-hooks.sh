#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --row-fork-hooks
node integral/beam-transpose-test.js --row-fork-hooks
node integral/port-hooks-stage.js --row-fork-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-fork-hooks
node integral/port-hooks-audit.js --row-fork-hooks
node integral/rhythm-audit.js --row-fork-hooks
node integral/rhythm-census.js --row-fork-hooks
node integral/augmentation-audit.js --row-fork-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-fork-hooks
node integral/beam-port-audit.js --row-fork-hooks
node integral/hook-census-audit.js --row-fork-hooks
