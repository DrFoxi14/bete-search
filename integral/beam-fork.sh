#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-fork-test.js
node integral/beam-fork-stage.js
node integral/beam-strip-audit.js --beam-fork
node integral/pair-ledger.js --beam-fork
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-fork
node integral/rhythm-audit.js --beam-fork
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-turn.json')
const current=require('./data/int-results/rhythm-beam-fork.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
