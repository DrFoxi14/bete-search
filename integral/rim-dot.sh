#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rim-carrier-test.js --rim-dot
node integral/rim-dot-stage.js --rim-dot
node integral/rim-dot-audit.js --rim-dot
node integral/pair-ledger.js --rim-dot
node integral/rhythm-test.js
node integral/rhythm-stage.js --rim-dot
node integral/rhythm-audit.js --rim-dot
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rim-carrier.json')
const current=require('./data/int-results/rhythm-rim-dot.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rim-dot
node integral/beam-contact-audit.js --rim-dot
node integral/head-confusions.js --rim-dot
