#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/mass-cut-test.js
node integral/mass-cut-stage.js
node integral/mass-cut-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --mass-cut
node integral/rhythm-audit.js --mass-cut
