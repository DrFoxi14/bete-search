#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/dot-owners-test.js --dot-owners
node integral/dot-owners-stage.js --dot-owners
node integral/dot-ownership.js --adjacent-dots
node integral/dot-ownership.js --dot-owners
node integral/dot-owners-audit.js --dot-owners
node integral/pair-ledger.js --dot-owners
node integral/rhythm-test.js
node integral/rhythm-stage.js --dot-owners
node integral/rhythm-audit.js --dot-owners
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-adjacent-dots.json')
const current=require('./data/int-results/rhythm-dot-owners.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --dot-owners
node integral/beam-contact-audit.js --dot-owners
node integral/head-confusions.js --dot-owners
node integral/head-stem-disagreements.js --dot-owners
node integral/beam-reference-contacts.js
