#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/port-hooks-test.js --paired-cycle-hooks
node integral/beam-transpose-test.js --paired-cycle-hooks
node integral/port-hooks-stage.js --paired-cycle-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --paired-cycle-hooks
node integral/port-hooks-audit.js --paired-cycle-hooks
node integral/rhythm-audit.js --paired-cycle-hooks
node integral/rhythm-census.js --paired-cycle-hooks
node integral/augmentation-audit.js --paired-cycle-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --paired-cycle-hooks
node integral/beam-port-audit.js --paired-cycle-hooks
node integral/hook-census-audit.js --paired-cycle-hooks
