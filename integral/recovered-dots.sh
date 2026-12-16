#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/recovered-dots-test.js --recovered-dots
node integral/recovered-dots-stage.js --recovered-dots
node integral/dot-ownership.js --sharp-ports
node integral/dot-ownership.js --recovered-dots
node integral/recovered-dots-audit.js --recovered-dots
node integral/pair-ledger.js --recovered-dots
node integral/rhythm-test.js
node integral/rhythm-stage.js --recovered-dots
node integral/rhythm-audit.js --recovered-dots
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-sharp-ports.json')
const current=require('./data/int-results/rhythm-recovered-dots.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --recovered-dots
node integral/beam-contact-audit.js --recovered-dots
node integral/head-confusions.js --recovered-dots
node integral/head-stem-disagreements.js --recovered-dots
node integral/beam-reference-contacts.js
