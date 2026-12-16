#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-tips-test.js --ledger-tips
node integral/ledger-tips-stage.js --ledger-tips
node integral/dot-ownership.js --node-dots
node integral/dot-ownership.js --ledger-tips
node integral/dot-ink-audit.js --node-dots
node integral/dot-ink-audit.js --ledger-tips
node integral/ledger-tips-audit.js --ledger-tips
node integral/pair-ledger.js --ledger-tips
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-tips
node integral/rhythm-audit.js --ledger-tips
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-node-dots.json')
const current=require('./data/int-results/rhythm-ledger-tips.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --ledger-tips
node integral/beam-contact-audit.js --ledger-tips
node integral/head-confusions.js --ledger-tips
node integral/head-stem-disagreements.js --ledger-tips
node integral/beam-reference-contacts.js
