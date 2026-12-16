#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/detached-ring-test.js --detached-ring
node integral/row-theta-stage.js --detached-ring
node integral/row-theta-audit.js --detached-ring
node integral/pair-ledger.js --detached-ring
node integral/rhythm-test.js
node integral/rhythm-stage.js --detached-ring
node integral/rhythm-audit.js --detached-ring
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-row-mass-pair.json')
const current=require('./data/int-results/rhythm-detached-ring.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --detached-ring
node integral/beam-contact-audit.js --detached-ring
node integral/head-confusions.js --detached-ring
