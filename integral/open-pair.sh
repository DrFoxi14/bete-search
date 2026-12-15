#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/open-pair-test.js
node integral/open-pair-stage.js
node integral/bar-chords-audit.js
node integral/bar-chords-audit.js --open-pair
node integral/pair-ledger.js --open-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --open-pair
node integral/rhythm-audit.js --open-pair
