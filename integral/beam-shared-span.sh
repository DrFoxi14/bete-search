#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-shared-span
node integral/beam-continuation-stage.js --beam-shared-span
node integral/beam-carriers-audit.js --beam-shared-span
node integral/pair-ledger.js --beam-shared-span
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-shared-span
node integral/rhythm-audit.js --beam-shared-span
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-rungs.json')
const current=require('./data/int-results/rhythm-beam-shared-span.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
