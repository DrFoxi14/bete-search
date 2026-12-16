#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-continuation
node integral/beam-continuation-stage.js
node integral/beam-carriers-audit.js --beam-continuation
node integral/pair-ledger.js --beam-continuation
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-continuation
node integral/rhythm-audit.js --beam-continuation
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-carriers.json')
const current=require('./data/int-results/rhythm-beam-continuation.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
