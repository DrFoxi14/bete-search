#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-tip-links-test.js
node integral/beam-transpose-test.js --beam-tip-links
node integral/beam-tip-links-stage.js
node integral/rhythm-stage.js --beam-tip-links
node integral/rhythm-audit.js --beam-tip-links
node integral/augmentation-audit.js --beam-tip-links
sh integral/beam-fill.sh --beam-tip-links
node integral/beam-tip-links-audit.js
node integral/beam-domains-test.js
node integral/beam-domains-audit.js --beam-tip-links
node integral/beam-port-audit.js --beam-tip-links
node integral/beam-contact-audit.js --beam-tip-links
node integral/beam-mask-connectivity.js --beam-tip-links
node integral/boundary-misses.js --beam-tip-links
node integral/beam-surplus-audit.js --beam-tip-links
node integral/beam-overlap-audit.js --beam-tip-links
