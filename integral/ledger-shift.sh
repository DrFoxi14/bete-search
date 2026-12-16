#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-shift-test.js
node integral/ledger-shift-stage.js
node integral/ledger-shift-audit.js
node integral/pair-ledger.js --ledger-shift
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-shift
node integral/rhythm-audit.js --ledger-shift
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-ledger-stack.json')
const current=require('./data/int-results/rhythm-ledger-shift.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
