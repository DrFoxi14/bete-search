#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/node-dots-test.js --node-dots
node integral/node-dots-stage.js --node-dots
node integral/dot-ownership.js --dot-owners
node integral/dot-ownership.js --node-dots
node integral/recovered-dots-audit.js --node-dots
node integral/pair-ledger.js --node-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --node-dots
node integral/rhythm-audit.js --node-dots
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-dot-owners.json')
const current=require('./data/int-results/rhythm-node-dots.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --node-dots
node integral/beam-contact-audit.js --node-dots
node integral/head-confusions.js --node-dots
node integral/head-stem-disagreements.js --node-dots
node integral/beam-reference-contacts.js
