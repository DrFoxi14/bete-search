#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-mass-chain-test.js --chord-mass-chain
node integral/chord-mass-chain-stage.js --chord-mass-chain
node integral/chord-mass-chain-audit.js --chord-mass-chain
node integral/pair-ledger.js --chord-mass-chain
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-mass-chain
node integral/rhythm-audit.js --chord-mass-chain
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-incidence.json')
const current=require('./data/int-results/rhythm-chord-mass-chain.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --chord-mass-chain
node integral/beam-transpose-test.js --chord-mass-chain
node integral/head-confusions.js --chord-mass-chain
