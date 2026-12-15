#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/bar-chords-stage.js
node integral/bar-chords-test.js
node integral/bar-chords-audit.js
node integral/pair-ledger.js --bar-chords
node integral/rhythm-test.js
node integral/rhythm-stage.js --bar-chords
node integral/rhythm-audit.js --bar-chords
