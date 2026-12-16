#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/beam-transpose-test.js --shaft-continuation
node integral/shaft-continuation-stage.js --shaft-continuation
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-continuation
node integral/rhythm-audit.js --shaft-continuation
node integral/rhythm-census.js --shaft-continuation
node integral/boundary-owner-audit.js --shaft-continuation
node integral/augmentation-audit.js --shaft-continuation
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --shaft-continuation
node integral/beam-port-audit.js --shaft-continuation
node integral/beam-contact-audit.js --shaft-continuation
node integral/beam-mask-connectivity.js --shaft-continuation
node integral/boundary-misses.js --shaft-continuation
