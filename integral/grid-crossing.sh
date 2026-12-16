#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/grid-pair-test.js --grid-crossing
node integral/grid-pair-stage.js --grid-crossing
node integral/grid-pair-audit.js --grid-crossing
node integral/pair-ledger.js --grid-crossing
node integral/rhythm-test.js
node integral/rhythm-stage.js --grid-crossing
node integral/rhythm-audit.js --grid-crossing
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-grid-pair.json')
const current=require('./data/int-results/rhythm-grid-crossing.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --grid-crossing
node integral/beam-contact-audit.js --grid-crossing
node integral/head-confusions.js --grid-crossing
