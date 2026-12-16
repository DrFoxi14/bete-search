#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/shaft-chord-test.js --shaft-cycle-chords
node integral/beam-transpose-test.js --shaft-cycle-chords
node integral/shaft-chord-stage.js --shaft-cycle-chords
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-cycle-chords
node integral/rhythm-audit.js --shaft-cycle-chords
node integral/rhythm-census.js --shaft-cycle-chords
node integral/shaft-chord-audit.js --shaft-cycle-chords
node integral/augmentation-audit.js --shaft-cycle-chords
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --shaft-cycle-chords
node integral/beam-port-audit.js --shaft-cycle-chords
node integral/beam-contact-audit.js --shaft-cycle-chords
node integral/beam-mask-connectivity.js --shaft-cycle-chords
node integral/boundary-misses.js --shaft-cycle-chords
