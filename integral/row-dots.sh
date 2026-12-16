#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/recovered-dots-test.js --row-dots
node integral/recovered-dots-stage.js --row-dots
node integral/dot-ownership.js --ledger-dots
node integral/dot-ownership.js --row-dots
node integral/recovered-dots-audit.js --row-dots
node integral/pair-ledger.js --row-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --row-dots
node integral/rhythm-audit.js --row-dots
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-ledger-dots.json')
const current=require('./data/int-results/rhythm-row-dots.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --row-dots
node integral/beam-contact-audit.js --row-dots
node integral/head-confusions.js --row-dots
node integral/head-stem-disagreements.js --row-dots
node integral/beam-reference-contacts.js
