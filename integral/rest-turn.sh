#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rest-test.js --rest-turn
node integral/ownership-stage.js --rest-turn
node integral/attachment-audit.js --rest-turn
node integral/pair-ledger.js --rest-turn
node integral/rhythm-test.js
node integral/rhythm-stage.js --rest-turn
node integral/rhythm-audit.js --rest-turn
node integral/head-confusions.js --rest-turn
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-rest-hook.json')
const current=require('./data/int-results/rhythm-rest-turn.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
