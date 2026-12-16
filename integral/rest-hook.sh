#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-test.js
node integral/ownership-stage.js --rest-hook
node integral/attachment-audit.js --rest-hook
node integral/pair-ledger.js --rest-hook
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-hook
node integral/rhythm-audit.js --rest-hook
node integral/head-confusions.js --rest-hook
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-grid-cycle.json')
const current=require('./data/int-results/rhythm-rest-hook.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
