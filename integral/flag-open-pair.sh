#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/flag-loop-pair-test.js --flag-open-pair
node integral/beam-transpose-test.js --flag-open-pair
node integral/flag-loop-pair-stage.js --flag-open-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-open-pair
node integral/flag-loop-pair-audit.js --flag-open-pair
node integral/rhythm-audit.js --flag-open-pair
node integral/rhythm-census.js --flag-open-pair
node integral/augmentation-audit.js --flag-open-pair
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --flag-open-pair
node integral/beam-port-audit.js --flag-open-pair
node integral/flag-loop-pair-census.js --flag-open-pair
node integral/beam-contact-audit.js --flag-open-pair
node integral/beam-mask-connectivity.js --flag-open-pair
node integral/flag-pair-contact-audit.js --flag-open-pair
