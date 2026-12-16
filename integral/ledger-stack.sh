#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-stack-test.js
node integral/beam-fork-stage.js --ledger-stack
node integral/beam-strip-audit.js --ledger-stack
node integral/pair-ledger.js --ledger-stack
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-stack
node integral/rhythm-audit.js --ledger-stack
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-lens.json')
const current=require('./data/int-results/rhythm-ledger-stack.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
