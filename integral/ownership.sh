#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ownership-test.js
node integral/ownership-stage.js
node integral/attachment-audit.js --ownership
node integral/rhythm-test.js
node integral/rhythm-stage.js --ownership
node integral/rhythm-audit.js --ownership
