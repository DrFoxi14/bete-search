#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-shaft-pair-test.js --beam-shaft-pair
node integral/beam-shaft-pair-stage.js --beam-shaft-pair
node integral/beam-shaft-pair-audit.js --beam-shaft-pair
node integral/pair-ledger.js --beam-shaft-pair
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-shaft-pair
node integral/rhythm-audit.js --beam-shaft-pair
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-closed-end.json')
const current=require('./data/int-results/rhythm-beam-shaft-pair.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-shaft-pair
node - <<'JS'
const assert=require('assert/strict')
const {report}=require('./data/int-results/beam-shaft-pair.json')
const {records}=require('./data/int-results/beam-shaft-pair-contacts.json')
for(const {page,contacts} of report)for(const key of contacts){
	const t=records.find(t=>t.page===page&&t.key===key)
	assert(t.found&&t.path==='connected')
}
