#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-double-hook-test.js --rest-terminal
node integral/rest-double-hook-stage.js --rest-terminal
node integral/rest-double-hook-audit.js --rest-terminal
node integral/pair-ledger.js --rest-terminal
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-terminal
node integral/rhythm-audit.js --rest-terminal
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-branch.json')
const current=require('./data/int-results/rhythm-rest-terminal.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --rest-terminal
node integral/beam-contact-audit.js --rest-terminal
node integral/head-confusions.js --rest-terminal
