#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-beam-hooks-test.js --row-beam-hooks
node integral/beam-transpose-test.js --row-beam-hooks
node integral/row-beam-hooks-stage.js --row-beam-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-beam-hooks
node integral/row-beam-hooks-audit.js --row-beam-hooks
node integral/rhythm-audit.js --row-beam-hooks
