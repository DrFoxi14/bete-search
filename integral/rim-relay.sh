#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rim-carrier-test.js --rim-relay
node integral/row-theta-stage.js --rim-relay
node integral/row-theta-audit.js --rim-relay
node integral/pair-ledger.js --rim-relay
node integral/rhythm-test.js
node integral/rhythm-stage.js --rim-relay
node integral/rhythm-audit.js --rim-relay
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rim-outside.json')
const current=require('./data/int-results/rhythm-rim-relay.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rim-relay
node integral/beam-contact-audit.js --rim-relay
node integral/head-confusions.js --rim-relay
