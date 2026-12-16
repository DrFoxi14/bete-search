#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-row-gap-test.js --beam-row-gap
node integral/beam-row-gap-stage.js --beam-row-gap
node integral/beam-opposite-audit.js --beam-row-gap
node integral/pair-ledger.js --beam-row-gap
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-row-gap
node integral/rhythm-audit.js --beam-row-gap
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-bar-crossing.json')
const current=require('./data/int-results/rhythm-beam-row-gap.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-row-gap
