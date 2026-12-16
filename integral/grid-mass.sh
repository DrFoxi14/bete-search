#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/grid-mass-test.js --grid-mass
node integral/grid-mass-stage.js --grid-mass
node integral/grid-mass-audit.js --grid-mass
node integral/pair-ledger.js --grid-mass
node integral/rhythm-test.js
node integral/rhythm-stage.js --grid-mass
node integral/rhythm-audit.js --grid-mass
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-shaft-pair.json')
const current=require('./data/int-results/rhythm-grid-mass.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --grid-mass
node integral/beam-contact-audit.js --grid-mass
node integral/head-confusions.js --grid-mass
