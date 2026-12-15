#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/fork-test.js
node integral/ownership-stage.js --fork
node integral/attachment-audit.js --fork
node integral/rhythm-test.js
node integral/rhythm-stage.js --fork
node integral/rhythm-audit.js --fork
