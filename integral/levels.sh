#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/levels-test.js
node integral/span-stage.js --levels
node integral/span-audit.js --levels
node integral/rhythm-test.js
node integral/rhythm-stage.js --levels
node integral/rhythm-audit.js --levels
