#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flag-conflicts-test.js --flag-conflicts
node integral/beam-transpose-test.js --flag-conflicts
node integral/flag-conflicts-stage.js --flag-conflicts
node integral/rhythm-test.js
node integral/rhythm-stage.js --flag-conflicts
node integral/flag-conflicts-audit.js --flag-conflicts
node integral/rhythm-audit.js --flag-conflicts
node integral/beam-domains-test.js
node integral/beam-domains-audit.js
node integral/beam-port-test.js
node integral/beam-transpose-test.js --beam-ports
node integral/beam-port-audit.js
