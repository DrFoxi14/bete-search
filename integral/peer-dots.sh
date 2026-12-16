#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/peer-dots-test.js --peer-dots
node integral/beam-transpose-test.js --peer-dots
node integral/peer-dots-stage.js --peer-dots
node integral/dot-ownership.js --outer-chord-dots
node integral/dot-ownership.js --peer-dots
node integral/recovered-dots-audit.js --peer-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --peer-dots
node integral/rhythm-audit.js --peer-dots
