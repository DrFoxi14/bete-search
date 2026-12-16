#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-row-trace-test.js
node integral/beam-transpose-test.js --beam-row-trace
node integral/beam-row-trace-stage.js
node integral/rhythm-stage.js --beam-row-trace
node integral/rhythm-audit.js --beam-row-trace
node integral/augmentation-audit.js --beam-row-trace
sh integral/beam-fill.sh --beam-row-trace
node integral/beam-row-trace-audit.js
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-row-trace
node integral/beam-port-audit.js --beam-row-trace
node integral/beam-contact-audit.js --beam-row-trace
node integral/beam-mask-connectivity.js --beam-row-trace
node integral/boundary-misses.js --beam-row-trace
node integral/beam-surplus-audit.js --beam-row-trace
node integral/beam-overlap-audit.js --beam-row-trace
