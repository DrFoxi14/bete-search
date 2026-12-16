#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-rim-test.js --chord-rim
node integral/chord-rim-stage.js --chord-rim
node integral/chord-rim-audit.js --chord-rim
node integral/pair-ledger.js --chord-rim
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-rim
node integral/rhythm-audit.js --chord-rim
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-mass-chain.json')
const current=require('./data/int-results/rhythm-chord-rim.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --chord-rim
node integral/beam-transpose-test.js --chord-rim
node integral/head-confusions.js --chord-rim
