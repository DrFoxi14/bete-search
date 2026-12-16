#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-chord-test.js --shaft-chord-branches
node integral/beam-transpose-test.js --shaft-chord-branches
node integral/shaft-chord-stage.js --shaft-chord-branches
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-chord-branches
node integral/rhythm-audit.js --shaft-chord-branches
node integral/rhythm-census.js --shaft-chord-branches
node integral/shaft-chord-audit.js --shaft-chord-branches
node integral/augmentation-audit.js --shaft-chord-branches
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --shaft-chord-branches
node integral/beam-port-audit.js --shaft-chord-branches
node integral/beam-contact-audit.js --shaft-chord-branches
node integral/beam-mask-connectivity.js --shaft-chord-branches
node integral/boundary-misses.js --shaft-chord-branches
