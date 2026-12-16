#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --rim-hooks
node integral/beam-transpose-test.js --rim-hooks
node integral/port-hooks-stage.js --rim-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --rim-hooks
node integral/port-hooks-audit.js --rim-hooks
node integral/rhythm-audit.js --rim-hooks
node integral/rhythm-census.js --rim-hooks
node integral/augmentation-audit.js --rim-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --rim-hooks
node integral/beam-port-audit.js --rim-hooks
node integral/hook-census-audit.js --rim-hooks
