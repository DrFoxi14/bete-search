#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/paired-chord-arms-test.js --beam-end-chords
node integral/beam-transpose-test.js --beam-end-chords
node integral/beam-end-chords-stage.js --beam-end-chords
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-end-chords
node integral/beam-end-chords-audit.js --beam-end-chords
node integral/rhythm-audit.js --beam-end-chords
node integral/rhythm-census.js --beam-end-chords
node integral/augmentation-audit.js --beam-end-chords
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-end-chords
node integral/beam-port-audit.js --beam-end-chords
node integral/beam-end-chords-census.js --beam-end-chords
node integral/beam-contact-audit.js --beam-end-chords
node integral/beam-mask-connectivity.js --beam-end-chords
