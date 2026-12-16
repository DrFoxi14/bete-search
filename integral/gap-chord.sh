#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/gap-chord-test.js --gap-chord
node integral/beam-transpose-test.js --gap-chord
node integral/gap-chord-stage.js --gap-chord
node integral/rhythm-test.js
node integral/rhythm-stage.js --gap-chord
node integral/gap-chord-audit.js --gap-chord
node integral/rhythm-audit.js --gap-chord
