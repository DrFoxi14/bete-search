#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-endpoints-test.js --beam-endpoints
node integral/beam-transpose-test.js --beam-endpoints
node integral/beam-endpoints-stage.js --beam-endpoints
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-endpoints
node integral/rhythm-audit.js --beam-endpoints
node integral/rhythm-census.js --beam-endpoints
node integral/beam-endpoints-audit.js --beam-endpoints
node integral/augmentation-audit.js --beam-endpoints
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-endpoints
node integral/beam-port-audit.js --beam-endpoints
node integral/beam-contact-audit.js --beam-endpoints
node integral/beam-mask-connectivity.js --beam-endpoints
node integral/boundary-misses.js --beam-endpoints
node integral/beam-surplus-audit.js --beam-endpoints
