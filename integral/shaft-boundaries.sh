#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --shaft-boundaries
node integral/system-boundaries-stage.js --shaft-boundaries
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-boundaries
node integral/rhythm-audit.js --shaft-boundaries
node integral/rhythm-census.js --shaft-boundaries
node integral/system-boundaries-audit.js --shaft-boundaries
node integral/augmentation-audit.js --shaft-boundaries
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --shaft-boundaries
node integral/beam-port-audit.js --shaft-boundaries
node integral/beam-contact-audit.js --shaft-boundaries
node integral/beam-mask-connectivity.js --shaft-boundaries
node integral/boundary-misses.js --shaft-boundaries
