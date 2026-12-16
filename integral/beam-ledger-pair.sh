#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-ledger-pair-test.js --beam-ledger-pair
node integral/beam-ledger-pair-stage.js --beam-ledger-pair
node integral/beam-ledger-pair-audit.js --beam-ledger-pair
node integral/pair-ledger.js --beam-ledger-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-ledger-pair
node integral/rhythm-audit.js --beam-ledger-pair
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-row-gap.json')
const current=require('./data/int-results/rhythm-beam-ledger-pair.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-ledger-pair
