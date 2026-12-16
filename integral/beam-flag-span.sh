#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-flag-span-test.js --beam-flag-span
node integral/beam-flag-span-stage.js --beam-flag-span
node integral/beam-chord-release-audit.js --beam-flag-span
node integral/pair-ledger.js --beam-flag-span
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-flag-span
node integral/rhythm-audit.js --beam-flag-span
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-chord-release.json')
const current=require('./data/int-results/rhythm-beam-flag-span.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-flag-span
