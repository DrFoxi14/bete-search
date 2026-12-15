#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flag-bundle-stage.js
node integral/flag-bundle-test.js
node integral/beam-strip-audit.js --flag-bundle
node integral/pair-ledger.js --flag-bundle
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-bundle
node integral/rhythm-audit.js --flag-bundle
