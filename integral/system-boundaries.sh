#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/beam-transpose-test.js --system-boundaries
node integral/system-boundaries-stage.js --system-boundaries
node integral/rhythm-test.js
node integral/rhythm-stage.js --system-boundaries
node integral/rhythm-audit.js --system-boundaries
node integral/rhythm-census.js --system-boundaries
node integral/system-boundaries-audit.js
node integral/augmentation-audit.js --system-boundaries
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --system-boundaries
node integral/beam-port-audit.js --system-boundaries
node integral/beam-contact-audit.js --system-boundaries
node integral/beam-mask-connectivity.js --system-boundaries
node integral/boundary-misses.js --system-boundaries
