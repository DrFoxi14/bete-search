#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-union-test.js --beam-union
node integral/beam-transpose-test.js --beam-union
node integral/beam-union-stage.js --beam-union
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-union
node integral/rhythm-audit.js --beam-union
node integral/rhythm-census.js --beam-union
node integral/beam-union-audit.js --beam-union
node integral/augmentation-audit.js --beam-union
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-union
node integral/beam-port-audit.js --beam-union
node integral/beam-contact-audit.js --beam-union
node integral/beam-mask-connectivity.js --beam-union
node integral/boundary-misses.js --beam-union
node integral/beam-surplus-audit.js --beam-union
