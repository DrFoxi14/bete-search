#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/flag-loop-pair-test.js --bridge-head-cycle
node integral/beam-transpose-test.js --bridge-head-cycle
node integral/bridge-head-cycle-stage.js --bridge-head-cycle
node integral/rhythm-test.js
node integral/rhythm-stage.js --bridge-head-cycle
node integral/bridge-head-cycle-audit.js --bridge-head-cycle
node integral/rhythm-audit.js --bridge-head-cycle
node integral/rhythm-census.js --bridge-head-cycle
node integral/augmentation-audit.js --bridge-head-cycle
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --bridge-head-cycle
node integral/beam-port-audit.js --bridge-head-cycle
node integral/bridge-head-cycle-census.js --bridge-head-cycle
node integral/beam-contact-audit.js --bridge-head-cycle
node integral/beam-mask-connectivity.js --bridge-head-cycle
node integral/flag-pair-contact-audit.js --bridge-head-cycle
