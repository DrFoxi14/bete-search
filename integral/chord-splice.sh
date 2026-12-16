#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-splice-test.js --chord-splice
node integral/chord-splice-stage.js --chord-splice
node integral/chord-splice-audit.js --chord-splice
node integral/pair-ledger.js --chord-splice
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-splice
node integral/rhythm-audit.js --chord-splice
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-flag-ledger.json')
const current=require('./data/int-results/rhythm-chord-splice.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --chord-splice
node integral/beam-transpose-test.js --chord-splice
node integral/head-confusions.js --chord-splice
