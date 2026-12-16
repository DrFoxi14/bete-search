#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-double-hook-test.js --rest-inner-hook
node integral/rest-double-hook-stage.js --rest-inner-hook
node integral/rest-double-hook-audit.js --rest-inner-hook
node integral/pair-ledger.js --rest-inner-hook
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-inner-hook
node integral/rhythm-audit.js --rest-inner-hook
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-row-hook.json')
const current=require('./data/int-results/rhythm-rest-inner-hook.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rest-inner-hook
node integral/beam-contact-audit.js --rest-inner-hook
node integral/head-confusions.js --rest-inner-hook
