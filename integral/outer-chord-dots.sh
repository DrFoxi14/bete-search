#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/outer-chord-dots-test.js --outer-chord-dots
node integral/beam-transpose-test.js --outer-chord-dots
node integral/outer-chord-dots-stage.js --outer-chord-dots
node integral/dot-ownership.js --paired-chord-arms
node integral/dot-ownership.js --outer-chord-dots
node integral/recovered-dots-audit.js --outer-chord-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --outer-chord-dots
node integral/rhythm-audit.js --outer-chord-dots
