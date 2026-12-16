#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-cycles-test.js
node integral/beam-cycles-stage.js
node integral/beam-cycles-audit.js
node integral/pair-ledger.js --beam-cycles
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-cycles
node integral/rhythm-audit.js --beam-cycles
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-ledger-shift.json')
const current=require('./data/int-results/rhythm-beam-cycles.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
