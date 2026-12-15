#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/accidental-test.js
node integral/accidental-stage.js
node integral/accidental-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --accidental
node integral/rhythm-audit.js --accidental
