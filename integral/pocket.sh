#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pocket-test.js
node integral/pocket-stage.js
node integral/pocket-audit.js
node integral/pair-ledger.js --key
node integral/pair-ledger.js --pocket
node integral/rhythm-test.js
node integral/rhythm-stage.js --pocket
node integral/rhythm-audit.js --pocket
