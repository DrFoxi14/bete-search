#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/ledger-bridge-test.js --ledger-bridge
node integral/ledger-bridge-stage.js --ledger-bridge
node integral/ledger-bridge-audit.js --ledger-bridge
node integral/pair-ledger.js --ledger-bridge
node integral/rhythm-test.js
node integral/rhythm-stage.js --ledger-bridge
node integral/rhythm-audit.js --ledger-bridge
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-opposed-ledger.json')
const current=require('./data/int-results/rhythm-ledger-bridge.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --ledger-bridge
node integral/beam-contact-audit.js --ledger-bridge
node integral/head-confusions.js --ledger-bridge
node integral/head-stem-disagreements.js --ledger-bridge
node integral/beam-reference-contacts.js
