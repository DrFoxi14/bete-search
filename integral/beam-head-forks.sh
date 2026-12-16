#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-head-forks-test.js --beam-head-forks
node integral/beam-transpose-test.js --beam-head-forks
node integral/beam-head-forks-stage.js --beam-head-forks
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-head-forks
node integral/rhythm-audit.js --beam-head-forks
node integral/rhythm-census.js --beam-head-forks
node integral/beam-head-forks-audit.js --beam-head-forks
node integral/augmentation-audit.js --beam-head-forks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-head-forks
node integral/beam-port-audit.js --beam-head-forks
node integral/beam-contact-audit.js --beam-head-forks
node integral/beam-mask-connectivity.js --beam-head-forks
node integral/boundary-misses.js --beam-head-forks
