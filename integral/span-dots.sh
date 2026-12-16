#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/span-dots-test.js --span-dots
node integral/beam-transpose-test.js --span-dots
node integral/span-dots-stage.js --span-dots
node integral/dot-ownership.js --ledger-cross
node integral/dot-ownership.js --span-dots
node integral/recovered-dots-audit.js --span-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --span-dots
node integral/rhythm-audit.js --span-dots
node integral/augmentation-test.js
node integral/augmentation-audit.js --ledger-cross
node integral/augmentation-audit.js --span-dots
