#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rim-carrier-test.js --rim-outside
node integral/row-theta-stage.js --rim-outside
node integral/row-theta-audit.js --rim-outside
node integral/pair-ledger.js --rim-outside
node integral/rhythm-test.js
node integral/rhythm-stage.js --rim-outside
node integral/rhythm-audit.js --rim-outside
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rim-dot.json')
const current=require('./data/int-results/rhythm-rim-outside.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rim-outside
node integral/beam-contact-audit.js --rim-outside
node integral/head-confusions.js --rim-outside
