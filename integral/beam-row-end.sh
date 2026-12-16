#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-carriers-test.js --beam-row-end
node integral/beam-continuation-stage.js --beam-row-end
node integral/beam-carriers-audit.js --beam-row-end
node integral/pair-ledger.js --beam-row-end
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-row-end
node integral/rhythm-audit.js --beam-row-end
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-shared-span.json')
const current=require('./data/int-results/rhythm-beam-row-end.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
