#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-flag-boundary-test.js
node integral/beam-transpose-test.js --ledger-flag-boundary
node integral/ledger-flag-boundary-stage.js
node integral/rhythm-stage.js --ledger-flag-boundary
node integral/rhythm-audit.js --ledger-flag-boundary
node integral/augmentation-audit.js --ledger-flag-boundary
sh integral/beam-fill.sh --ledger-flag-boundary
node integral/ledger-flag-boundary-audit.js
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --ledger-flag-boundary
node integral/beam-port-audit.js --ledger-flag-boundary
node integral/beam-contact-audit.js --ledger-flag-boundary
node integral/beam-mask-connectivity.js --ledger-flag-boundary
node integral/boundary-misses.js --ledger-flag-boundary
node integral/beam-surplus-audit.js --ledger-flag-boundary
node integral/beam-overlap-audit.js --ledger-flag-boundary
