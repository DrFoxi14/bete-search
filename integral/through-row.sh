#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/through-row-stage.js
node integral/through-row-test.js
node integral/through-row-audit.js
node integral/pair-ledger.js --through-row
node integral/rhythm-test.js
node integral/rhythm-stage.js --through-row
node integral/rhythm-audit.js --through-row
