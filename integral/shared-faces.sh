#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/shared-faces-test.js --shared-faces
node integral/shared-faces-stage.js --shared-faces
node integral/shared-faces-audit.js --shared-faces
node integral/pair-ledger.js --shared-faces
node integral/rhythm-test.js
node integral/rhythm-stage.js --shared-faces
node integral/rhythm-audit.js --shared-faces
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-paired-faces.json')
const current=require('./data/int-results/rhythm-shared-faces.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --shared-faces
node integral/beam-contact-audit.js --shared-faces
node integral/head-confusions.js --shared-faces
