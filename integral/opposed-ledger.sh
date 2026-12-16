#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/opposed-ledger-test.js --opposed-ledger
node integral/opposed-ledger-stage.js --opposed-ledger
node integral/opposed-ledger-audit.js --opposed-ledger
node integral/pair-ledger.js --opposed-ledger
node integral/rhythm-test.js
node integral/rhythm-stage.js --opposed-ledger
node integral/rhythm-audit.js --opposed-ledger
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-twin-rim.json')
const current=require('./data/int-results/rhythm-opposed-ledger.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --opposed-ledger
node integral/beam-contact-audit.js --opposed-ledger
node integral/head-confusions.js --opposed-ledger
node integral/head-stem-disagreements.js --opposed-ledger
