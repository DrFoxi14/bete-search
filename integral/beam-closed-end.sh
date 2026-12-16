#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-closed-end-test.js --beam-closed-end
node integral/beam-closed-end-stage.js --beam-closed-end
node integral/beam-closed-end-audit.js --beam-closed-end
node integral/pair-ledger.js --beam-closed-end
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-closed-end
node integral/rhythm-audit.js --beam-closed-end
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-bridge-splice.json')
const current=require('./data/int-results/rhythm-beam-closed-end.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-closed-end
node - <<'JS'
const assert=require('assert/strict')
const {report}=require('./data/int-results/beam-closed-end.json')
const {records}=require('./data/int-results/beam-closed-end-contacts.json')
for(const {page,contacts} of report)for(const {key,contact} of contacts){
	const record=records.find(t=>t.page===page&&t.key===key)
	assert(record.found)
	assert.equal(record.path==='connected',contact!=='detached')
}
node integral/beam-transpose-test.js --beam-bridge-splice
node integral/beam-transpose-test.js --beam-closed-end
