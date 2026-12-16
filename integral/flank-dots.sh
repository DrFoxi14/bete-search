#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flank-dots-test.js
node integral/beam-transpose-test.js --flank-dots
node integral/flank-dots-stage.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --flank-dots
node integral/rhythm-audit.js --flank-dots
node integral/augmentation-test.js
node integral/augmentation-audit.js --flank-dots
node integral/flank-dots-audit.js
