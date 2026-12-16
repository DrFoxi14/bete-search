#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/lobe-ports-test.js --lobe-ports
node integral/lobe-ports-stage.js --lobe-ports
node integral/lobe-ports-audit.js --lobe-ports
node integral/pair-ledger.js --lobe-ports
node integral/rhythm-test.js
node integral/rhythm-stage.js --lobe-ports
node integral/rhythm-audit.js --lobe-ports
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-sign-branches.json')
const current=require('./data/int-results/rhythm-lobe-ports.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --lobe-ports
node integral/beam-contact-audit.js --lobe-ports
node integral/head-confusions.js --lobe-ports
