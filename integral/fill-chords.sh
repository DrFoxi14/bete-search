#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rhythm-test.js
node integral/fill-stage.js
node integral/fill-test.js
node integral/beam-transpose-test.js --fill-chords
node integral/fill-audit.js
node integral/rhythm-audit.js --repeat-pairs --fill-chords
