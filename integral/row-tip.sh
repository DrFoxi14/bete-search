#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-tip-test.js
node integral/beam-transpose-test.js --row-tip
node integral/row-tip-stage.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-tip
node integral/rhythm-audit.js --row-tip
node integral/augmentation-test.js
node integral/augmentation-audit.js --row-tip
node integral/row-tip-audit.js
