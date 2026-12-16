#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/shaft-ring-test.js --shaft-ring
node integral/shaft-ring-stage.js --shaft-ring
node integral/shaft-ring-audit.js --shaft-ring
node integral/pair-ledger.js --shaft-ring
node integral/rhythm-test.js
node integral/rhythm-stage.js --shaft-ring
node integral/rhythm-audit.js --shaft-ring
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-shared-faces.json')
const current=require('./data/int-results/rhythm-shaft-ring.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --shaft-ring
node integral/beam-contact-audit.js --shaft-ring
node integral/head-confusions.js --shaft-ring
