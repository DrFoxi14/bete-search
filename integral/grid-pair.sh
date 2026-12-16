#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/grid-pair-test.js --grid-pair
node integral/grid-pair-stage.js --grid-pair
node integral/grid-pair-audit.js --grid-pair
node integral/pair-ledger.js --grid-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --grid-pair
node integral/rhythm-audit.js --grid-pair
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-rim-return.json')
const current=require('./data/int-results/rhythm-grid-pair.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --grid-pair
node integral/beam-contact-audit.js --grid-pair
node integral/head-confusions.js --grid-pair
