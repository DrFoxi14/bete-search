#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-chord-release-test.js --beam-chord-release
node integral/beam-chord-release-stage.js --beam-chord-release
node integral/beam-chord-release-audit.js --beam-chord-release
node integral/pair-ledger.js --beam-chord-release
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-chord-release
node integral/rhythm-audit.js --beam-chord-release
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-ladder.json')
const current=require('./data/int-results/rhythm-beam-chord-release.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-chord-release
