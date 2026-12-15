#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-return-test.js
node integral/row-return-stage.js
node integral/pocket-audit.js
node integral/pocket-audit.js --row-return
node integral/pair-ledger.js --row-return
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-return
node integral/rhythm-audit.js --row-return
