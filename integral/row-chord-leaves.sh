#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/row-chord-leaves-test.js --row-chord-leaves
node integral/beam-transpose-test.js --row-chord-leaves
node integral/row-chord-leaves-stage.js --row-chord-leaves
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-chord-leaves
node integral/rhythm-audit.js --row-chord-leaves
node integral/rhythm-census.js --row-chord-leaves
node integral/row-chord-leaves-audit.js --row-chord-leaves
node integral/augmentation-audit.js --row-chord-leaves
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-chord-leaves
node integral/beam-port-audit.js --row-chord-leaves
node integral/beam-contact-audit.js --row-chord-leaves
node integral/beam-mask-connectivity.js --row-chord-leaves
node integral/boundary-misses.js --row-chord-leaves
