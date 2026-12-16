#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ink-tip-test.js
node integral/flat-prefix-test.js --sharp-pair
node integral/flat-prefix-stage.js --sharp-pair
node integral/flat-prefix-audit.js --sharp-pair
node integral/pair-ledger.js --sharp-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --sharp-pair
node integral/rhythm-audit.js --sharp-pair
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-flat-pair.json')
const current=require('./data/int-results/rhythm-sharp-pair.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --sharp-pair
node integral/beam-contact-audit.js --sharp-pair
node integral/head-confusions.js --sharp-pair
node integral/head-stem-disagreements.js --sharp-pair
node integral/beam-reference-contacts.js
