#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-interior-stage.js
node integral/beam-interior-test.js
node integral/bar-chords-audit.js --beam-interior
node integral/pair-ledger.js --beam-interior
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-interior
node integral/rhythm-audit.js --beam-interior
