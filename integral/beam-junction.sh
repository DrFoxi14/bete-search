#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-junction-stage.js
node integral/beam-junction-test.js
node integral/beam-strip-audit.js --beam-junction
node integral/pair-ledger.js --beam-junction
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-junction
node integral/rhythm-audit.js --beam-junction
node integral/head-confusions.js --beam-junction
