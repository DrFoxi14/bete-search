#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --open-fork-hooks
node integral/beam-transpose-test.js --open-fork-hooks
node integral/port-hooks-stage.js --open-fork-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --open-fork-hooks
node integral/port-hooks-audit.js --open-fork-hooks
node integral/rhythm-audit.js --open-fork-hooks
node integral/rhythm-census.js --open-fork-hooks
node integral/augmentation-audit.js --open-fork-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --open-fork-hooks
node integral/beam-port-audit.js --open-fork-hooks
node integral/hook-census-audit.js --open-fork-hooks
node integral/beam-contact-audit.js --open-fork-hooks
node integral/beam-mask-connectivity.js --open-fork-hooks
