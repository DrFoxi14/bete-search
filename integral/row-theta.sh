#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/row-theta-test.js --row-theta
node integral/row-theta-stage.js --row-theta
node integral/row-theta-audit.js --row-theta
node integral/pair-ledger.js --row-theta
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-theta
node integral/rhythm-audit.js --row-theta
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-shaft-ring.json')
const current=require('./data/int-results/rhythm-row-theta.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --row-theta
node integral/beam-contact-audit.js --row-theta
node integral/head-confusions.js --row-theta
