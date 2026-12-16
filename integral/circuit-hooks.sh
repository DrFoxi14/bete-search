#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/port-hooks-test.js --circuit-hooks
node integral/beam-transpose-test.js --circuit-hooks
node integral/port-hooks-stage.js --circuit-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --circuit-hooks
node integral/port-hooks-audit.js --circuit-hooks
node integral/rhythm-audit.js --circuit-hooks
node integral/rhythm-census.js --circuit-hooks
node integral/augmentation-audit.js --circuit-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --circuit-hooks
node integral/beam-port-audit.js --circuit-hooks
node integral/hook-census-audit.js
