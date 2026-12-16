#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-obligation-test.js --ledger-fragments
node integral/beam-transpose-test.js --ledger-fragments
node integral/ledger-obligation-stage.js --ledger-fragments
node integral/rhythm-stage.js --ledger-fragments
node integral/rhythm-audit.js --ledger-fragments
node integral/augmentation-audit.js --ledger-fragments
sh integral/beam-fill.sh --ledger-fragments
node integral/ledger-obligation-audit.js --ledger-fragments
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --ledger-fragments
node integral/beam-port-audit.js --ledger-fragments
node integral/beam-contact-audit.js --ledger-fragments
node integral/beam-mask-connectivity.js --ledger-fragments
node integral/boundary-misses.js --ledger-fragments
node integral/beam-surplus-audit.js --ledger-fragments
node integral/beam-overlap-audit.js --ledger-fragments
