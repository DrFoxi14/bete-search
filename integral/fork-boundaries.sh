#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --fork-boundaries
node integral/system-boundaries-stage.js --fork-boundaries
node integral/rhythm-test.js
node integral/rhythm-stage.js --fork-boundaries
node integral/rhythm-audit.js --fork-boundaries
node integral/rhythm-census.js --fork-boundaries
node integral/system-boundaries-audit.js --fork-boundaries
node integral/augmentation-audit.js --fork-boundaries
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --fork-boundaries
node integral/beam-port-audit.js --fork-boundaries
node integral/beam-contact-audit.js --fork-boundaries
node integral/beam-mask-connectivity.js --fork-boundaries
node integral/boundary-misses.js --fork-boundaries
