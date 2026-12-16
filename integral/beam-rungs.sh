#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-rungs
node integral/beam-continuation-stage.js --beam-rungs
node integral/beam-carriers-audit.js --beam-rungs
node integral/pair-ledger.js --beam-rungs
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-rungs
node integral/rhythm-audit.js --beam-rungs
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-terminal-mass.json')
const current=require('./data/int-results/rhythm-beam-rungs.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
