#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-incidence-test.js --chord-incidence
node integral/chord-incidence-stage.js --chord-incidence
node integral/chord-incidence-audit.js --chord-incidence
node integral/pair-ledger.js --chord-incidence
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-incidence
node integral/rhythm-audit.js --chord-incidence
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-chord-splice.json')
const current=require('./data/int-results/rhythm-chord-incidence.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --chord-incidence
node integral/beam-transpose-test.js --chord-incidence
node integral/head-confusions.js --chord-incidence
