#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/return-test.js
node integral/return-stage.js
node integral/attachment-audit.js --return
node integral/rhythm-test.js
node integral/rhythm-stage.js --return
node integral/rhythm-audit.js --return
