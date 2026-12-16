#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-through-head-test.js --beam-through-head
node integral/beam-through-head-stage.js --beam-through-head
node integral/beam-through-head-audit.js --beam-through-head
node integral/pair-ledger.js --beam-through-head
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-through-head
node integral/rhythm-audit.js --beam-through-head
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-opposite.json')
const current=require('./data/int-results/rhythm-beam-through-head.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-through-head
