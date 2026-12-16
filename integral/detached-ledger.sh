#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --detached-ledger
node integral/detached-ledger-stage.js --detached-ledger
node integral/rhythm-test.js
node integral/rhythm-stage.js --detached-ledger
node integral/rhythm-audit.js --detached-ledger
node integral/rhythm-census.js --detached-ledger
node integral/detached-ledger-audit.js --detached-ledger
node integral/augmentation-audit.js --detached-ledger
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --detached-ledger
node integral/beam-port-audit.js --detached-ledger
node integral/beam-contact-audit.js --detached-ledger
node integral/beam-mask-connectivity.js --detached-ledger
node integral/boundary-misses.js --detached-ledger
