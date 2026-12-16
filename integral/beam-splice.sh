#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-splice-test.js --beam-splice
node integral/beam-splice-stage.js --beam-splice
node integral/beam-splice-audit.js --beam-splice
node integral/pair-ledger.js --beam-splice
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-splice
node integral/rhythm-audit.js --beam-splice
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-ledger-pair.json')
const current=require('./data/int-results/rhythm-beam-splice.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-splice
