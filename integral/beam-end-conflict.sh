#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/flag-loop-pair-test.js --beam-end-conflict
node integral/beam-transpose-test.js --beam-end-conflict
node integral/flag-loop-pair-stage.js --beam-end-conflict
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-end-conflict
node integral/flag-loop-pair-audit.js --beam-end-conflict
node integral/rhythm-audit.js --beam-end-conflict
node integral/rhythm-census.js --beam-end-conflict
node integral/augmentation-audit.js --beam-end-conflict
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-end-conflict
node integral/beam-port-audit.js --beam-end-conflict
node integral/flag-loop-pair-census.js --beam-end-conflict
node integral/beam-contact-audit.js --beam-end-conflict
node integral/beam-mask-connectivity.js --beam-end-conflict
node integral/flag-pair-contact-audit.js --beam-end-conflict
