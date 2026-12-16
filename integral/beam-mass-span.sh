#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-mass-span-test.js --beam-mass-span
node integral/beam-transpose-test.js --beam-mass-span
node integral/beam-mass-span-stage.js --beam-mass-span
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-mass-span
node integral/rhythm-audit.js --beam-mass-span
node integral/rhythm-census.js --beam-mass-span
node integral/beam-mass-span-audit.js --beam-mass-span
node integral/augmentation-audit.js --beam-mass-span
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-mass-span
node integral/beam-port-audit.js --beam-mass-span
node integral/beam-contact-audit.js --beam-mass-span
node integral/beam-mask-connectivity.js --beam-mass-span
node integral/boundary-misses.js --beam-mass-span
node integral/beam-surplus-audit.js --beam-mass-span
node integral/beam-overlap-audit.js --beam-mass-span
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --beam-mass-span
node integral/joint-rhythm-audit.js --beam-mass-span
node integral/chord-reference-audit.js
node integral/beam-contact-readings-audit.js --beam-mass-span
