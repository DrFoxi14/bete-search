#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/node-dots-test.js --node-dots
node integral/repeat-pairs-test.js --repeat-pairs
node integral/repeat-pairs-stage.js --repeat-pairs
node integral/dot-ownership.js --ledger-tips
node integral/dot-ownership.js --repeat-pairs
node integral/dot-ink-audit.js --ledger-tips
node integral/dot-ink-audit.js --repeat-pairs
node integral/repeat-pairs-audit.js --repeat-pairs
node integral/repeat-coverage.js
node integral/pair-ledger.js --repeat-pairs
node integral/rhythm-test.js
node integral/rhythm-stage.js --repeat-pairs
node integral/rhythm-audit.js --repeat-pairs
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-ledger-tips.json')
const current=require('./data/int-results/rhythm-repeat-pairs.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --repeat-pairs
node integral/beam-contact-audit.js --repeat-pairs
node integral/head-confusions.js --repeat-pairs
node integral/head-stem-disagreements.js --repeat-pairs
node integral/beam-reference-contacts.js
