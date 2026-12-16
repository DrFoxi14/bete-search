#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --boundary-loops
node integral/boundary-loops-stage.js --boundary-loops
node integral/rhythm-test.js
node integral/rhythm-stage.js --boundary-loops
node integral/rhythm-audit.js --boundary-loops
node integral/rhythm-census.js --boundary-loops
node integral/boundary-loops-audit.js --boundary-loops
node integral/augmentation-audit.js --boundary-loops
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --boundary-loops
node integral/beam-port-audit.js --boundary-loops
node integral/beam-contact-audit.js --boundary-loops
node integral/beam-mask-connectivity.js --boundary-loops
node integral/boundary-misses.js --boundary-loops
