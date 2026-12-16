#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-theta-test.js --row-mass-pair
node integral/row-theta-stage.js --row-mass-pair
node integral/row-theta-audit.js --row-mass-pair
node integral/pair-ledger.js --row-mass-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-mass-pair
node integral/rhythm-audit.js --row-mass-pair
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-row-theta.json')
const current=require('./data/int-results/rhythm-row-mass-pair.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --row-mass-pair
node integral/beam-contact-audit.js --row-mass-pair
node integral/head-confusions.js --row-mass-pair
