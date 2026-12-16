#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/detached-ring-test.js --paired-dots
node integral/row-theta-stage.js --paired-dots
node integral/row-theta-audit.js --paired-dots
node integral/pair-ledger.js --paired-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --paired-dots
node integral/rhythm-audit.js --paired-dots
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-detached-ring.json')
const current=require('./data/int-results/rhythm-paired-dots.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --paired-dots
node integral/beam-contact-audit.js --paired-dots
node integral/head-confusions.js --paired-dots
