#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/exterior-arms-test.js --exterior-arms
node integral/beam-transpose-test.js --exterior-arms
node integral/exterior-arms-stage.js --exterior-arms
node integral/rhythm-test.js
node integral/rhythm-stage.js --exterior-arms
node integral/exterior-arms-audit.js --exterior-arms
node integral/rhythm-audit.js --exterior-arms
