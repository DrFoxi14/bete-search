#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-row-forks-test.js --chord-flag-ledger
node integral/chord-flag-ledger-stage.js --chord-flag-ledger
node integral/row-theta-audit.js --chord-flag-ledger
node integral/pair-ledger.js --chord-flag-ledger
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-flag-ledger
node integral/rhythm-audit.js --chord-flag-ledger
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-row-forks.json')
const current=require('./data/int-results/rhythm-chord-flag-ledger.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --chord-flag-ledger
node integral/beam-contact-audit.js --chord-flag-ledger
node integral/head-confusions.js --chord-flag-ledger
