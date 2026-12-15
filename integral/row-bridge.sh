#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-bridge-test.js
node integral/row-bridge-stage.js
node integral/row-bridge-audit.js
node integral/pair-ledger.js --row-bridge
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-bridge
node integral/rhythm-audit.js --row-bridge
