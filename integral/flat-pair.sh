#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flat-prefix-test.js --flat-pair
node integral/flat-prefix-stage.js --flat-pair
node integral/flat-prefix-audit.js --flat-pair
node integral/pair-ledger.js --flat-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --flat-pair
node integral/rhythm-audit.js --flat-pair
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-flat-prefix.json')
const current=require('./data/int-results/rhythm-flat-pair.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --flat-pair
node integral/beam-contact-audit.js --flat-pair
node integral/head-confusions.js --flat-pair
node integral/head-stem-disagreements.js --flat-pair
node integral/beam-reference-contacts.js
