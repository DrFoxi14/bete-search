#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-obligation-test.js
node integral/beam-transpose-test.js --ledger-obligation
node integral/ledger-obligation-stage.js
node integral/rhythm-stage.js --ledger-obligation
node integral/rhythm-audit.js --ledger-obligation
node integral/augmentation-audit.js --ledger-obligation
sh integral/beam-fill.sh --ledger-obligation
node integral/ledger-obligation-audit.js
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --ledger-obligation
node integral/beam-port-audit.js --ledger-obligation
node integral/beam-contact-audit.js --ledger-obligation
node integral/beam-mask-connectivity.js --ledger-obligation
node integral/boundary-misses.js --ledger-obligation
node integral/beam-surplus-audit.js --ledger-obligation
node integral/beam-overlap-audit.js --ledger-obligation
