#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-chord-test.js --shaft-fork-return
node integral/beam-transpose-test.js --shaft-fork-return
node integral/shaft-chord-stage.js --shaft-fork-return
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-fork-return
node integral/rhythm-audit.js --shaft-fork-return
node integral/rhythm-census.js --shaft-fork-return
node integral/shaft-chord-audit.js --shaft-fork-return
node integral/augmentation-audit.js --shaft-fork-return
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --shaft-fork-return
node integral/beam-port-audit.js --shaft-fork-return
node integral/beam-contact-audit.js --shaft-fork-return
node integral/beam-mask-connectivity.js --shaft-fork-return
node integral/boundary-misses.js --shaft-fork-return
