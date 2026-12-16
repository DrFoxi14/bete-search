#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --shaft-end-hooks
node integral/beam-transpose-test.js --shaft-end-hooks
node integral/port-hooks-stage.js --shaft-end-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-end-hooks
node integral/port-hooks-audit.js --shaft-end-hooks
node integral/rhythm-audit.js --shaft-end-hooks
node integral/rhythm-census.js --shaft-end-hooks
node integral/augmentation-audit.js --shaft-end-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --shaft-end-hooks
node integral/beam-port-audit.js --shaft-end-hooks
node integral/hook-census-audit.js --shaft-end-hooks
