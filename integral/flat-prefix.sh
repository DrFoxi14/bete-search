#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/flat-prefix-test.js --flat-prefix
node integral/flat-prefix-stage.js --flat-prefix
node integral/flat-prefix-audit.js --flat-prefix
node integral/pair-ledger.js --flat-prefix
node integral/rhythm-test.js
node integral/rhythm-stage.js --flat-prefix
node integral/rhythm-audit.js --flat-prefix
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-ledger-bridge.json')
const current=require('./data/int-results/rhythm-flat-prefix.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --flat-prefix
node integral/beam-contact-audit.js --flat-prefix
node integral/head-confusions.js --flat-prefix
node integral/head-stem-disagreements.js --flat-prefix
node integral/beam-reference-contacts.js
