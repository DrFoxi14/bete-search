#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/paired-chord-arms-test.js --paired-chord-arms
node integral/beam-transpose-test.js --paired-chord-arms
node integral/paired-chord-arms-stage.js --paired-chord-arms
node integral/rhythm-test.js
node integral/rhythm-stage.js --paired-chord-arms
node integral/paired-chord-arms-audit.js --paired-chord-arms
node integral/rhythm-audit.js --paired-chord-arms
