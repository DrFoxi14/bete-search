#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-face-owner-test.js --beam-face-owner
node integral/beam-transpose-test.js --beam-face-owner
node integral/beam-face-owner-stage.js --beam-face-owner
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-face-owner
node integral/rhythm-audit.js --beam-face-owner
node integral/rhythm-census.js --beam-face-owner
node integral/beam-through-tip-audit.js --beam-face-owner
node integral/augmentation-audit.js --beam-face-owner
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-face-owner
node integral/beam-port-audit.js --beam-face-owner
node integral/beam-contact-audit.js --beam-face-owner
node integral/beam-mask-connectivity.js --beam-face-owner
node integral/boundary-misses.js --beam-face-owner
node integral/beam-surplus-audit.js --beam-face-owner
node integral/beam-overlap-audit.js --beam-face-owner
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --beam-face-owner
node integral/joint-rhythm-audit.js --beam-face-owner
node integral/chord-reference-audit.js
node integral/beam-contact-readings-audit.js --beam-face-owner
