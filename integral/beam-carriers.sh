#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js
node integral/beam-carriers-stage.js
node integral/beam-carriers-audit.js
node integral/pair-ledger.js --beam-carriers
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-carriers
node integral/rhythm-audit.js --beam-carriers
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-cycles.json')
const current=require('./data/int-results/rhythm-beam-carriers.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
