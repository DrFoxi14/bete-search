#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-path-test.js
node integral/chord-path-stage.js
node integral/carrier-audit.js --chord-path
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-path
node integral/rhythm-audit.js --chord-path
