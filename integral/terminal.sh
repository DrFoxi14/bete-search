#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/terminal-test.js
node integral/branches-stage.js --terminal
node integral/carrier-audit.js --terminal
node integral/rhythm-test.js
node integral/rhythm-stage.js --terminal
node integral/rhythm-audit.js --terminal
