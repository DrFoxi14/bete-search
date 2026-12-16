#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/row-lobe-test.js --row-lobe
node integral/beam-transpose-test.js --row-lobe
node integral/row-lobe-stage.js --row-lobe
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-lobe
node integral/rhythm-audit.js --row-lobe
node integral/rhythm-census.js --row-lobe
node integral/row-lobe-audit.js --row-lobe
node integral/augmentation-audit.js --row-lobe
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-lobe
node integral/beam-port-audit.js --row-lobe
node integral/beam-contact-audit.js --row-lobe
node integral/beam-mask-connectivity.js --row-lobe
node integral/boundary-misses.js --row-lobe
node integral/beam-surplus-audit.js --row-lobe
node integral/beam-overlap-audit.js --row-lobe
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --row-lobe
node integral/joint-rhythm-audit.js --row-lobe
node integral/chord-reference-audit.js
node integral/row-lobe-joint-audit.js
