#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-opposite-test.js --beam-opposite
node integral/beam-opposite-stage.js --beam-opposite
node integral/beam-opposite-audit.js --beam-opposite
node integral/pair-ledger.js --beam-opposite
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-opposite
node integral/rhythm-audit.js --beam-opposite
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-open-chain.json')
const current=require('./data/int-results/rhythm-beam-opposite.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-opposite
