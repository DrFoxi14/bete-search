#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-open-chain
node integral/beam-open-chain-stage.js --beam-open-chain
node integral/beam-inner-audit.js --beam-open-chain
node integral/pair-ledger.js --beam-open-chain
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-open-chain
node integral/rhythm-audit.js --beam-open-chain
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-extra-contacts.json')
const current=require('./data/int-results/rhythm-beam-open-chain.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-open-chain
