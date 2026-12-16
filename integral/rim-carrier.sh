#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rim-carrier-test.js --rim-carrier
node integral/row-theta-stage.js --rim-carrier
node integral/row-theta-audit.js --rim-carrier
node integral/pair-ledger.js --rim-carrier
node integral/rhythm-test.js
node integral/rhythm-stage.js --rim-carrier
node integral/rhythm-audit.js --rim-carrier
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-paired-dots.json')
const current=require('./data/int-results/rhythm-rim-carrier.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rim-carrier
node integral/beam-contact-audit.js --rim-carrier
node integral/head-confusions.js --rim-carrier
