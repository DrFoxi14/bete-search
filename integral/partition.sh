#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/partition-test.js
node integral/partition-stage.js
node integral/partition-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --partition
node integral/rhythm-audit.js --partition
