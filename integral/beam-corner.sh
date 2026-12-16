#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --beam-corner
node integral/beam-corner-stage.js --beam-corner
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-corner
node integral/rhythm-audit.js --beam-corner
node integral/rhythm-census.js --beam-corner
node integral/beam-corner-audit.js --beam-corner
node integral/augmentation-audit.js --beam-corner
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-corner
node integral/beam-port-audit.js --beam-corner
node integral/beam-contact-audit.js --beam-corner
node integral/beam-mask-connectivity.js --beam-corner
node integral/boundary-misses.js --beam-corner
