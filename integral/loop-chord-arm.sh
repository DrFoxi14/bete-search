#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/paired-chord-arms-test.js --loop-chord-arm
node integral/beam-transpose-test.js --loop-chord-arm
node integral/paired-chord-arms-stage.js --loop-chord-arm
node integral/rhythm-test.js
node integral/rhythm-stage.js --loop-chord-arm
node integral/paired-chord-arms-audit.js --loop-chord-arm
node integral/rhythm-audit.js --loop-chord-arm
node integral/rhythm-census.js --loop-chord-arm
node integral/augmentation-audit.js --loop-chord-arm
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --loop-chord-arm
node integral/beam-port-audit.js --loop-chord-arm
node integral/loop-chord-census.js
node integral/beam-contact-audit.js --loop-chord-arm
node integral/beam-mask-connectivity.js --loop-chord-arm
