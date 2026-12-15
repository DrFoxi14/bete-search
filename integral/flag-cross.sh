#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flag-bundle-stage.js --flag-cross
node integral/flag-bundle-test.js --flag-cross
node integral/beam-strip-audit.js --flag-cross
node integral/pair-ledger.js --flag-cross
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-cross
node integral/rhythm-audit.js --flag-cross
