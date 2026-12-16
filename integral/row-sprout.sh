#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/row-sprout-test.js --row-sprout
node integral/beam-transpose-test.js --row-sprout
node integral/row-sprout-stage.js --row-sprout
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-sprout
node integral/rhythm-audit.js --row-sprout
node integral/rhythm-census.js --row-sprout
node integral/row-sprout-audit.js --row-sprout
node integral/augmentation-audit.js --row-sprout
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-sprout
node integral/beam-port-audit.js --row-sprout
node integral/beam-contact-audit.js --row-sprout
node integral/beam-mask-connectivity.js --row-sprout
node integral/boundary-misses.js --row-sprout
node integral/beam-surplus-audit.js --row-sprout
node integral/beam-overlap-audit.js --row-sprout
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --row-sprout
node integral/joint-rhythm-audit.js --row-sprout
