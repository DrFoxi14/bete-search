#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-dot-hooks-test.js --beam-dot-hooks
node integral/beam-dot-hooks-stage.js --beam-dot-hooks
node integral/beam-through-head-audit.js --beam-dot-hooks
node integral/pair-ledger.js --beam-dot-hooks
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-dot-hooks
node integral/rhythm-audit.js --beam-dot-hooks
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-through-head.json')
const current=require('./data/int-results/rhythm-beam-dot-hooks.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-dot-hooks
node integral/beam-hook-readings.js --beam-dot-hooks
