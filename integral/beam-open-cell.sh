#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-open-cell-test.js --beam-open-cell
node integral/beam-transpose-test.js --beam-open-cell
node integral/beam-open-cell-stage.js --beam-open-cell
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-open-cell
node integral/rhythm-audit.js --beam-open-cell
node integral/rhythm-census.js --beam-open-cell
node integral/beam-open-cell-audit.js --beam-open-cell
node integral/augmentation-audit.js --beam-open-cell
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-open-cell
node integral/beam-port-audit.js --beam-open-cell
node integral/beam-contact-audit.js --beam-open-cell
node integral/beam-mask-connectivity.js --beam-open-cell
node integral/boundary-misses.js --beam-open-cell
node integral/beam-surplus-audit.js --beam-open-cell
node integral/beam-overlap-audit.js --beam-open-cell
