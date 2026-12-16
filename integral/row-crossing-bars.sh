#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-crossing-bars-test.js
node integral/beam-transpose-test.js --row-crossing-bars
node integral/row-crossing-bars-stage.js
node integral/rhythm-stage.js --row-crossing-bars
node integral/rhythm-audit.js --row-crossing-bars
node integral/augmentation-audit.js --row-crossing-bars
sh integral/beam-fill.sh --row-crossing-bars
node integral/row-crossing-bars-audit.js
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-crossing-bars
node integral/beam-port-audit.js --row-crossing-bars
node integral/beam-contact-audit.js --row-crossing-bars
node integral/beam-mask-connectivity.js --row-crossing-bars
node integral/boundary-misses.js --row-crossing-bars
node integral/beam-surplus-audit.js --row-crossing-bars
node integral/beam-overlap-audit.js --row-crossing-bars
