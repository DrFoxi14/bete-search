#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-double-hook-test.js --rest-fork-open
node integral/rest-double-hook-stage.js --rest-fork-open
node integral/rest-double-hook-audit.js --rest-fork-open
node integral/pair-ledger.js --rest-fork-open
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-fork-open
node integral/rhythm-audit.js --rest-fork-open
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-double-hook.json')
const current=require('./data/int-results/rhythm-rest-fork-open.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rest-fork-open
node integral/beam-contact-audit.js --rest-fork-open
node integral/head-confusions.js --rest-fork-open
