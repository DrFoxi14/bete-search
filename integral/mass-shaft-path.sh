#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-rim-test.js
node integral/beam-transpose-test.js --mass-shaft-path
node integral/mass-shaft-stage.js --mass-shaft-path
node integral/rhythm-test.js
node integral/rhythm-stage.js --mass-shaft-path
node integral/rhythm-audit.js --mass-shaft-path
node integral/rhythm-census.js --mass-shaft-path
node integral/mass-shaft-audit.js
node integral/augmentation-audit.js --mass-shaft-path
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --mass-shaft-path
node integral/beam-port-audit.js --mass-shaft-path
node integral/beam-contact-audit.js --mass-shaft-path
node integral/beam-mask-connectivity.js --mass-shaft-path
node integral/flag-pair-contact-audit.js --mass-shaft-path
