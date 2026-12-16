#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/terminal-shaft-test.js --terminal-shaft
node integral/terminal-shaft-stage.js --terminal-shaft
node integral/terminal-shaft-audit.js --terminal-shaft
node integral/pair-ledger.js --terminal-shaft
node integral/rhythm-test.js
node integral/rhythm-stage.js --terminal-shaft
node integral/rhythm-audit.js --terminal-shaft
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-gap-owner.json')
const current=require('./data/int-results/rhythm-terminal-shaft.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-transpose-test.js --terminal-shaft
node integral/beam-contact-audit.js --terminal-shaft
node integral/head-confusions.js --terminal-shaft
