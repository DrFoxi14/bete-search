#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/recovered-dots-test.js --adjacent-dots
node integral/recovered-dots-stage.js --adjacent-dots
node integral/dot-ownership.js --row-dots
node integral/dot-ownership.js --adjacent-dots
node integral/recovered-dots-audit.js --adjacent-dots
node integral/pair-ledger.js --adjacent-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --adjacent-dots
node integral/rhythm-audit.js --adjacent-dots
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-row-dots.json')
const current=require('./data/int-results/rhythm-adjacent-dots.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --adjacent-dots
node integral/beam-contact-audit.js --adjacent-dots
node integral/head-confusions.js --adjacent-dots
node integral/head-stem-disagreements.js --adjacent-dots
node integral/beam-reference-contacts.js
