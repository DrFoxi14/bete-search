#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-bay-stage.js --beam-return
node integral/beam-return-test.js
node integral/beam-strip-audit.js --beam-return
node integral/pair-ledger.js --beam-return
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-return
node integral/rhythm-audit.js --beam-return
