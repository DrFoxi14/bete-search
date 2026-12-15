#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-turn-stage.js
node integral/beam-turn-test.js
node integral/beam-turn-audit.js
node integral/pair-ledger.js --beam-turn
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-turn
node integral/rhythm-audit.js --beam-turn
