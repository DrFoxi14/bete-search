#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/port-ownership-test.js --port-ownership
node integral/beam-transpose-test.js --port-ownership
node integral/port-ownership-stage.js --port-ownership
node integral/rhythm-test.js
node integral/rhythm-stage.js --port-ownership
node integral/rhythm-audit.js --port-ownership
node integral/rhythm-census.js --port-ownership
node integral/augmentation-audit.js --port-ownership
node integral/port-ownership-audit.js
