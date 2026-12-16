#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --beam-window
node integral/beam-window-stage.js --beam-window
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-window
node integral/rhythm-audit.js --beam-window
node integral/rhythm-census.js --beam-window
node integral/beam-window-audit.js --beam-window
node integral/augmentation-audit.js --beam-window
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-window
node integral/beam-port-audit.js --beam-window
node integral/beam-contact-audit.js --beam-window
node integral/beam-mask-connectivity.js --beam-window
node integral/boundary-misses.js --beam-window
