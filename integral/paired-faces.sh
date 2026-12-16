#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/paired-faces-test.js --paired-faces
node integral/paired-faces-stage.js --paired-faces
node integral/paired-faces-audit.js --paired-faces
node integral/pair-ledger.js --paired-faces
node integral/rhythm-test.js
node integral/rhythm-stage.js --paired-faces
node integral/rhythm-audit.js --paired-faces
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-natural-arms.json')
const current=require('./data/int-results/rhythm-paired-faces.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --paired-faces
node integral/beam-contact-audit.js --paired-faces
node integral/head-confusions.js --paired-faces
