#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-double-hook-test.js --rest-mass-fork
node integral/rest-double-hook-stage.js --rest-mass-fork
node integral/rest-double-hook-audit.js --rest-mass-fork
node integral/pair-ledger.js --rest-mass-fork
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-mass-fork
node integral/rhythm-audit.js --rest-mass-fork
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rim-relay.json')
const current=require('./data/int-results/rhythm-rest-mass-fork.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rest-mass-fork
node integral/beam-contact-audit.js --rest-mass-fork
node integral/head-confusions.js --rest-mass-fork
