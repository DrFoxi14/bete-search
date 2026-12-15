#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-lanes-stage.js
node integral/beam-lanes-test.js
node integral/beam-lanes-audit.js
node integral/pair-ledger.js --beam-lanes
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-lanes
node integral/rhythm-audit.js --beam-lanes
