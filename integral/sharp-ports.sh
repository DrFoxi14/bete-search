#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-tip-test.js
node integral/ink-ports-test.js
node integral/flat-prefix-test.js --sharp-ports
node integral/flat-prefix-stage.js --sharp-ports
node integral/flat-prefix-audit.js --sharp-ports
node integral/pair-ledger.js --sharp-ports
node integral/rhythm-test.js
node integral/rhythm-stage.js --sharp-ports
node integral/rhythm-audit.js --sharp-ports
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-sharp-pair.json')
const current=require('./data/int-results/rhythm-sharp-ports.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --sharp-ports
node integral/beam-contact-audit.js --sharp-ports
node integral/head-confusions.js --sharp-ports
node integral/head-stem-disagreements.js --sharp-ports
node integral/beam-reference-contacts.js
