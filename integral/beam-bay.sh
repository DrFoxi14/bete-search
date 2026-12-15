#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-bay-stage.js
node integral/beam-bay-test.js
node integral/beam-strip-audit.js --beam-bay
node integral/pair-ledger.js --beam-bay
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-bay
node integral/rhythm-audit.js --beam-bay
