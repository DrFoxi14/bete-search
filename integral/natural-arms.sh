#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-double-hook-test.js --natural-arms
node integral/rest-double-hook-stage.js --natural-arms
node integral/rest-double-hook-audit.js --natural-arms
node integral/pair-ledger.js --natural-arms
node integral/rhythm-test.js
node integral/rhythm-stage.js --natural-arms
node integral/rhythm-audit.js --natural-arms
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-fork-open.json')
const current=require('./data/int-results/rhythm-natural-arms.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --natural-arms
node integral/beam-contact-audit.js --natural-arms
node integral/head-confusions.js --natural-arms
