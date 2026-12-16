#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/twin-rim-test.js --twin-rim
node integral/twin-rim-stage.js --twin-rim
node integral/twin-rim-audit.js --twin-rim
node integral/pair-ledger.js --twin-rim
node integral/rhythm-test.js
node integral/rhythm-stage.js --twin-rim
node integral/rhythm-audit.js --twin-rim
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-terminal-shaft.json')
const current=require('./data/int-results/rhythm-twin-rim.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --twin-rim
node integral/beam-contact-audit.js --twin-rim
node integral/head-confusions.js --twin-rim
node integral/head-stem-disagreements.js --twin-rim
