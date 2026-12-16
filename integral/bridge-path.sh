#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/bridge-test.js
node integral/bridge-path-test.js --bridge-path
node integral/rhythm-stage.js --bridge-path
node integral/rhythm-audit.js --bridge-path
node integral/augmentation-audit.js --bridge-path
sh integral/beam-fill.sh --bridge-path
node integral/bridge-path-audit.js --bridge-path
