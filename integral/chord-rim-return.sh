#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-rim-test.js --chord-rim-return
node integral/chord-rim-stage.js --chord-rim-return
node integral/chord-rim-audit.js --chord-rim-return
node integral/pair-ledger.js --chord-rim-return
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-rim-return
node integral/rhythm-audit.js --chord-rim-return
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-rim-gap.json')
const current=require('./data/int-results/rhythm-chord-rim-return.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --chord-rim-return
node integral/beam-transpose-test.js --chord-rim-return
node integral/head-confusions.js --chord-rim-return
