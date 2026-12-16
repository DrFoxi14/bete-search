#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/recovered-dots-test.js --ledger-dots
node integral/recovered-dots-stage.js --ledger-dots
node integral/dot-ownership.js --recovered-dots
node integral/dot-ownership.js --ledger-dots
node integral/recovered-dots-audit.js --ledger-dots
node integral/pair-ledger.js --ledger-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-dots
node integral/rhythm-audit.js --ledger-dots
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-recovered-dots.json')
const current=require('./data/int-results/rhythm-ledger-dots.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --ledger-dots
node integral/beam-contact-audit.js --ledger-dots
node integral/head-confusions.js --ledger-dots
node integral/head-stem-disagreements.js --ledger-dots
node integral/beam-reference-contacts.js
