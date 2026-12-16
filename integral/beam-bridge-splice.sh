#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-splice-test.js --beam-bridge-splice
node integral/beam-splice-stage.js --beam-bridge-splice
node integral/beam-splice-audit.js --beam-bridge-splice
node integral/pair-ledger.js --beam-bridge-splice
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-bridge-splice
node integral/rhythm-audit.js --beam-bridge-splice
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-row-fork.json')
const current=require('./data/int-results/rhythm-beam-bridge-splice.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-bridge-splice
