#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-route-cycle-test.js --beam-route-cycle
node integral/beam-route-cycle-stage.js --beam-route-cycle
node integral/beam-through-head-audit.js --beam-route-cycle
node integral/pair-ledger.js --beam-route-cycle
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-route-cycle
node integral/rhythm-audit.js --beam-route-cycle
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-dot-hooks.json')
const current=require('./data/int-results/rhythm-beam-route-cycle.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-route-cycle
