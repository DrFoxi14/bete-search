#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/span-test.js
node integral/span-stage.js
node integral/span-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --span
node integral/rhythm-audit.js --span
