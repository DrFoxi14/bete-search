#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/opposed-rows-test.js
node integral/beam-transpose-test.js --opposed-rows
node integral/opposed-rows-stage.js
node integral/rhythm-stage.js --opposed-rows
node integral/rhythm-audit.js --opposed-rows
node integral/augmentation-audit.js --opposed-rows
sh integral/beam-fill.sh --opposed-rows
node integral/opposed-rows-audit.js
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --opposed-rows
node integral/beam-port-audit.js --opposed-rows
node integral/beam-contact-audit.js --opposed-rows
node integral/beam-mask-connectivity.js --opposed-rows
node integral/boundary-misses.js --opposed-rows
node integral/beam-surplus-audit.js --opposed-rows
node integral/beam-overlap-audit.js --opposed-rows
