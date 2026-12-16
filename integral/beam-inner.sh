#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-inner
node integral/beam-inner-stage.js --beam-inner
node integral/beam-inner-audit.js --beam-inner
node integral/pair-ledger.js --beam-inner
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-inner
node integral/rhythm-audit.js --beam-inner
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-nested.json')
const current=require('./data/int-results/rhythm-beam-inner.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
