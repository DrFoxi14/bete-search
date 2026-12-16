#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/flag-loop-pair-test.js --flag-loop-pair
node integral/beam-transpose-test.js --flag-loop-pair
node integral/flag-loop-pair-stage.js --flag-loop-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-loop-pair
node integral/flag-loop-pair-audit.js --flag-loop-pair
node integral/rhythm-audit.js --flag-loop-pair
node integral/rhythm-census.js --flag-loop-pair
node integral/augmentation-audit.js --flag-loop-pair
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --flag-loop-pair
node integral/beam-port-audit.js --flag-loop-pair
node integral/flag-loop-pair-census.js
node integral/beam-contact-audit.js --flag-loop-pair
node integral/beam-mask-connectivity.js --flag-loop-pair
node integral/flag-pair-contact-audit.js --flag-loop-pair
