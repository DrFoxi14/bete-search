#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/gap-owner-test.js --gap-owner
node integral/gap-owner-stage.js --gap-owner
node integral/gap-owner-audit.js --gap-owner
node integral/pair-ledger.js --gap-owner
node integral/rhythm-test.js
node integral/rhythm-stage.js --gap-owner
node integral/rhythm-audit.js --gap-owner
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-lobe-ports.json')
const current=require('./data/int-results/rhythm-gap-owner.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --gap-owner
node integral/beam-contact-audit.js --gap-owner
node integral/head-confusions.js --gap-owner
