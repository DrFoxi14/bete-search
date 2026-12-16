#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-cross-test.js --ledger-cross
node integral/beam-transpose-test.js --ledger-cross
node integral/ledger-cross-stage.js --ledger-cross
node integral/dot-ownership.js --peer-dots
node integral/dot-ownership.js --ledger-cross
node integral/ledger-cross-audit.js --ledger-cross
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-cross
node integral/rhythm-audit.js --ledger-cross
