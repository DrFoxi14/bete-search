#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --row-loop-hooks
node integral/beam-transpose-test.js --row-loop-hooks
node integral/port-hooks-stage.js --row-loop-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-loop-hooks
node integral/port-hooks-audit.js --row-loop-hooks
node integral/rhythm-audit.js --row-loop-hooks
node integral/rhythm-census.js --row-loop-hooks
node integral/augmentation-audit.js --row-loop-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-loop-hooks
node integral/beam-port-audit.js --row-loop-hooks
node integral/hook-census-audit.js --row-loop-hooks
node integral/beam-contact-audit.js --row-loop-hooks
node integral/beam-mask-connectivity.js --row-loop-hooks
