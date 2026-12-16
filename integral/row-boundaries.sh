#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/beam-transpose-test.js --row-boundaries
node integral/system-boundaries-stage.js --row-boundaries
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-boundaries
node integral/rhythm-audit.js --row-boundaries
node integral/rhythm-census.js --row-boundaries
node integral/system-boundaries-audit.js --row-boundaries
node integral/augmentation-audit.js --row-boundaries
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-boundaries
node integral/beam-port-audit.js --row-boundaries
node integral/beam-contact-audit.js --row-boundaries
node integral/beam-mask-connectivity.js --row-boundaries
node integral/boundary-misses.js --row-boundaries
