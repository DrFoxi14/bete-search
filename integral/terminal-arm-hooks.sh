#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/port-hooks-test.js --terminal-arm-hooks
node integral/beam-transpose-test.js --terminal-arm-hooks
node integral/port-hooks-stage.js --terminal-arm-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --terminal-arm-hooks
node integral/port-hooks-audit.js --terminal-arm-hooks
node integral/rhythm-audit.js --terminal-arm-hooks
node integral/rhythm-census.js --terminal-arm-hooks
node integral/augmentation-audit.js --terminal-arm-hooks
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --terminal-arm-hooks
node integral/beam-port-audit.js --terminal-arm-hooks
node integral/hook-census-audit.js --terminal-arm-hooks
node integral/beam-contact-audit.js --terminal-arm-hooks
node integral/beam-mask-connectivity.js --terminal-arm-hooks
