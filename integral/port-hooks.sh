#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/port-hooks-test.js --port-hooks
node integral/beam-transpose-test.js --port-hooks
node integral/port-hooks-stage.js --port-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --port-hooks
node integral/port-hooks-audit.js --port-hooks
node integral/rhythm-audit.js --port-hooks
node integral/rhythm-census.js --port-hooks
node integral/augmentation-audit.js --port-hooks
