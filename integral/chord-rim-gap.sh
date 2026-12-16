#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-rim-gap-test.js --chord-rim-gap
node integral/chord-rim-gap-stage.js --chord-rim-gap
node integral/chord-rim-gap-audit.js --chord-rim-gap
node integral/pair-ledger.js --chord-rim-gap
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-rim-gap
node integral/rhythm-audit.js --chord-rim-gap
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-rim.json')
const current=require('./data/int-results/rhythm-chord-rim-gap.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --chord-rim-gap
node integral/beam-transpose-test.js --chord-rim-gap
node integral/head-confusions.js --chord-rim-gap
