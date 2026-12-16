#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-ladder-test.js --beam-ladder
node integral/beam-ladder-stage.js --beam-ladder
node integral/beam-ladder-audit.js --beam-ladder
node integral/pair-ledger.js --beam-ladder
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-ladder
node integral/rhythm-audit.js --beam-ladder
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-route-cycle.json')
const current=require('./data/int-results/rhythm-beam-ladder.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-ladder
