#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/beam-transpose-test.js --inner-boundaries
node integral/system-boundaries-stage.js --inner-boundaries
node integral/rhythm-test.js
node integral/rhythm-stage.js --inner-boundaries
node integral/rhythm-audit.js --inner-boundaries
node integral/rhythm-census.js --inner-boundaries
node integral/system-boundaries-audit.js --inner-boundaries
node integral/augmentation-audit.js --inner-boundaries
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --inner-boundaries
node integral/beam-port-audit.js --inner-boundaries
node integral/beam-contact-audit.js --inner-boundaries
node integral/beam-mask-connectivity.js --inner-boundaries
node integral/boundary-misses.js --inner-boundaries
