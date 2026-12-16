#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --split-tip-hooks
node integral/beam-transpose-test.js --split-tip-hooks
node integral/port-hooks-stage.js --split-tip-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --split-tip-hooks
node integral/port-hooks-audit.js --split-tip-hooks
node integral/rhythm-audit.js --split-tip-hooks
node integral/rhythm-census.js --split-tip-hooks
node integral/augmentation-audit.js --split-tip-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --split-tip-hooks
node integral/beam-port-audit.js --split-tip-hooks
node integral/hook-census-audit.js --split-tip-hooks
