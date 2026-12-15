#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-border-stage.js
node integral/beam-border-test.js
node integral/beam-border-audit.js
node integral/pair-ledger.js --beam-border
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-border
node integral/rhythm-audit.js --beam-border
