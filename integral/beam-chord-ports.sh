#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-chord-ports-test.js --beam-chord-ports
node integral/beam-transpose-test.js --beam-chord-ports
node integral/beam-chord-ports-stage.js --beam-chord-ports
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-chord-ports
node integral/rhythm-audit.js --beam-chord-ports
node integral/rhythm-census.js --beam-chord-ports
node integral/beam-through-tip-audit.js --beam-chord-ports
node integral/augmentation-audit.js --beam-chord-ports
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-chord-ports
node integral/beam-port-audit.js --beam-chord-ports
node integral/beam-contact-audit.js --beam-chord-ports
node integral/beam-mask-connectivity.js --beam-chord-ports
node integral/boundary-misses.js --beam-chord-ports
node integral/beam-surplus-audit.js --beam-chord-ports
node integral/beam-overlap-audit.js --beam-chord-ports
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --beam-chord-ports
node integral/joint-rhythm-audit.js --beam-chord-ports
node integral/chord-reference-audit.js
node integral/beam-contact-readings-audit.js --beam-chord-ports
