#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-nested
node integral/beam-continuation-stage.js --beam-nested
node integral/beam-carriers-audit.js --beam-nested
node integral/pair-ledger.js --beam-nested
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-nested
node integral/rhythm-audit.js --beam-nested
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-row-end.json')
const current=require('./data/int-results/rhythm-beam-nested.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
