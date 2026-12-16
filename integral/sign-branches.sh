#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/sign-branches-test.js --sign-branches
node integral/sign-branches-stage.js --sign-branches
node integral/sign-branches-audit.js --sign-branches
node integral/pair-ledger.js --sign-branches
node integral/rhythm-test.js
node integral/rhythm-stage.js --sign-branches
node integral/rhythm-audit.js --sign-branches
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-signs.json')
const current=require('./data/int-results/rhythm-sign-branches.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --sign-branches
node integral/beam-contact-audit.js --sign-branches
node integral/head-confusions.js --sign-branches
