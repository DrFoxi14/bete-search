#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-boundaries-test.js
node integral/boundary-loops-test.js
node integral/ink-rim-test.js
node integral/row-boundaries-test.js
node integral/shaft-cycle-walk-test.js
node integral/flag-shaft-gap-test.js --flag-shaft-circuit
node integral/beam-transpose-test.js --flag-shaft-circuit
node integral/flag-shaft-gap-stage.js --flag-shaft-circuit
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-shaft-circuit
node integral/rhythm-audit.js --flag-shaft-circuit
node integral/rhythm-census.js --flag-shaft-circuit
node integral/flag-shaft-gap-audit.js --flag-shaft-circuit
node integral/augmentation-audit.js --flag-shaft-circuit
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --flag-shaft-circuit
node integral/beam-port-audit.js --flag-shaft-circuit
node integral/beam-contact-audit.js --flag-shaft-circuit
node integral/beam-mask-connectivity.js --flag-shaft-circuit
node integral/boundary-misses.js --flag-shaft-circuit
