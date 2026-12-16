#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-continuity-stage.js
node integral/pen-transfer-stage.js
node integral/rhythm-stage.js --pen-transfer
node integral/rhythm-audit.js --pen-transfer
node integral/pen-transfer-audit.js
