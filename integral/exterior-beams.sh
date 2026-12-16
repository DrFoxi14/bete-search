#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/exterior-beams-test.js --exterior-beams
node integral/beam-transpose-test.js --exterior-beams
node integral/exterior-beams-stage.js --exterior-beams
node integral/rhythm-test.js
node integral/rhythm-stage.js --exterior-beams
node integral/exterior-beams-audit.js --exterior-beams
node integral/rhythm-audit.js --exterior-beams
