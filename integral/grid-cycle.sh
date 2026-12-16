#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/grid-test.js
node integral/ownership-stage.js --grid-cycle
node integral/grid-order-test.js
node integral/attachment-audit.js --grid-cycle
node integral/pair-ledger.js --grid-cycle
node integral/rhythm-test.js
node integral/rhythm-stage.js --grid-cycle
node integral/rhythm-audit.js --grid-cycle
node integral/head-confusions.js --grid-cycle
