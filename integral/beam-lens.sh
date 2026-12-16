#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-lens-test.js
node integral/beam-lens-stage.js
node integral/beam-strip-audit.js --beam-lens
node integral/pair-ledger.js --beam-lens
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-lens
node integral/rhythm-audit.js --beam-lens
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-fork.json')
const current=require('./data/int-results/rhythm-beam-lens.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
