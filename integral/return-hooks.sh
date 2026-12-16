#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/port-hooks-test.js --return-hooks
node integral/beam-transpose-test.js --return-hooks
node integral/port-hooks-stage.js --return-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --return-hooks
node integral/port-hooks-audit.js --return-hooks
node integral/rhythm-audit.js --return-hooks
node integral/rhythm-census.js --return-hooks
node integral/augmentation-audit.js --return-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --return-hooks
node integral/beam-port-audit.js --return-hooks
node integral/hook-census-audit.js --return-hooks
