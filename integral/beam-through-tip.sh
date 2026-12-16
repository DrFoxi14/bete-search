#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-through-tip-test.js --beam-through-tip
node integral/beam-transpose-test.js --beam-through-tip
node integral/beam-through-tip-stage.js --beam-through-tip
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-through-tip
node integral/rhythm-audit.js --beam-through-tip
node integral/rhythm-census.js --beam-through-tip
node integral/beam-through-tip-audit.js --beam-through-tip
node integral/augmentation-audit.js --beam-through-tip
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-through-tip
node integral/beam-port-audit.js --beam-through-tip
node integral/beam-contact-audit.js --beam-through-tip
node integral/beam-mask-connectivity.js --beam-through-tip
node integral/boundary-misses.js --beam-through-tip
node integral/beam-surplus-audit.js --beam-through-tip
node integral/beam-overlap-audit.js --beam-through-tip
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --beam-through-tip
node integral/joint-rhythm-audit.js --beam-through-tip
node integral/chord-reference-audit.js
node integral/beam-contact-readings-audit.js --beam-through-tip
