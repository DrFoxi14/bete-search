#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --row-spur-hooks
node integral/beam-transpose-test.js --row-spur-hooks
node integral/port-hooks-stage.js --row-spur-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-spur-hooks
node integral/port-hooks-audit.js --row-spur-hooks
node integral/rhythm-audit.js --row-spur-hooks
node integral/rhythm-census.js --row-spur-hooks
node integral/row-spur-census.js
node integral/augmentation-audit.js --row-spur-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --row-spur-hooks
node integral/beam-port-audit.js --row-spur-hooks
node integral/beam-contact-audit.js --row-spur-hooks
node integral/beam-mask-connectivity.js --row-spur-hooks
node integral/flag-pair-contact-audit.js --row-spur-hooks
