#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-strip-stage.js --ledger-pair
node integral/ledger-pair-test.js
node integral/beam-strip-audit.js --ledger-pair
node integral/pair-ledger.js --ledger-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-pair
node integral/rhythm-audit.js --ledger-pair
