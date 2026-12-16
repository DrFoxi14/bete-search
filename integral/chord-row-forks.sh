#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/chord-row-forks-test.js --chord-row-forks
node integral/row-theta-stage.js --chord-row-forks
node integral/row-theta-audit.js --chord-row-forks
node integral/pair-ledger.js --chord-row-forks
node integral/rhythm-test.js
node integral/rhythm-stage.js --chord-row-forks
node integral/rhythm-audit.js --chord-row-forks
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-detached-fork.json')
const current=require('./data/int-results/rhythm-chord-row-forks.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --chord-row-forks
node integral/beam-contact-audit.js --chord-row-forks
node integral/head-confusions.js --chord-row-forks
