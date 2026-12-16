#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --clef-spines
node integral/clef-spines-stage.js --clef-spines
node integral/rhythm-test.js
node integral/rhythm-stage.js --clef-spines
node integral/rhythm-audit.js --clef-spines
node integral/rhythm-census.js --clef-spines
node integral/boundary-owner-audit.js --clef-spines
node integral/augmentation-audit.js --clef-spines
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --clef-spines
node integral/beam-port-audit.js --clef-spines
node integral/beam-contact-audit.js --clef-spines
node integral/beam-mask-connectivity.js --clef-spines
node integral/boundary-misses.js --clef-spines
