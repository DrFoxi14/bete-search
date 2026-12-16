#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-bar-crossing-test.js --beam-bar-crossing
node integral/beam-bar-crossing-stage.js --beam-bar-crossing
node integral/beam-bar-crossing-audit.js --beam-bar-crossing
node integral/pair-ledger.js --beam-bar-crossing
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-bar-crossing
node integral/rhythm-audit.js --beam-bar-crossing
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-flag-end.json')
const current=require('./data/int-results/rhythm-beam-bar-crossing.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-bar-crossing
