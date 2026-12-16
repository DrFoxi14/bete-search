#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rhythm-test.js
node integral/beam-domains-test.js
node integral/joint-rhythm-test.js
node integral/joint-rhythm-stage.js --beam-open-cell
node integral/joint-rhythm-audit.js --beam-open-cell
node integral/augmentation-audit.js --beam-open-cell
node integral/rhythm-census.js --beam-open-cell
