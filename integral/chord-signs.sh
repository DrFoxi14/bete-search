#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-signs-test.js --chord-signs
node integral/chord-signs-stage.js --chord-signs
node integral/chord-signs-audit.js --chord-signs
node integral/pair-ledger.js --chord-signs
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-signs
node integral/rhythm-audit.js --chord-signs
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-grid-crossing.json')
const current=require('./data/int-results/rhythm-chord-signs.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --chord-signs
node integral/beam-contact-audit.js --chord-signs
node integral/head-confusions.js --chord-signs
