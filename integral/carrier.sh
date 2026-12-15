#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/carrier-test.js
node integral/carrier-stage.js
node integral/carrier-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --carrier
node integral/rhythm-audit.js --carrier
