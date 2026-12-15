#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-strip-stage.js
node integral/beam-strip-test.js
node integral/beam-strip-audit.js
node integral/pair-ledger.js --beam-strip
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-strip
node integral/rhythm-audit.js --beam-strip
