#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-terminal-mass
node integral/beam-continuation-stage.js --beam-terminal-mass
node integral/beam-carriers-audit.js --beam-terminal-mass
node integral/pair-ledger.js --beam-terminal-mass
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-terminal-mass
node integral/rhythm-audit.js --beam-terminal-mass
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-continuation.json')
const current=require('./data/int-results/rhythm-beam-terminal-mass.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
