#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/detached-ring-test.js --detached-fork
node integral/row-theta-stage.js --detached-fork
node integral/row-theta-audit.js --detached-fork
node integral/pair-ledger.js --detached-fork
node integral/rhythm-test.js
node integral/rhythm-stage.js --detached-fork
node integral/rhythm-audit.js --detached-fork
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-terminal.json')
const current=require('./data/int-results/rhythm-detached-fork.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --detached-fork
node integral/beam-contact-audit.js --detached-fork
node integral/head-confusions.js --detached-fork
