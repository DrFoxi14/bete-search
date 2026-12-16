#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-double-hook-test.js --rest-double-hook
node integral/rest-double-hook-stage.js --rest-double-hook
node integral/rest-double-hook-audit.js --rest-double-hook
node integral/pair-ledger.js --rest-double-hook
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-double-hook
node integral/rhythm-audit.js --rest-double-hook
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-grid-mass.json')
const current=require('./data/int-results/rhythm-rest-double-hook.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rest-double-hook
node integral/beam-contact-audit.js --rest-double-hook
node integral/head-confusions.js --rest-double-hook
