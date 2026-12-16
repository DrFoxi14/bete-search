#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/beam-row-fork-test.js --beam-row-fork
node integral/beam-row-fork-stage.js --beam-row-fork
node integral/beam-row-fork-audit.js --beam-row-fork
node integral/pair-ledger.js --beam-row-fork
node integral/rhythm-test.js
node integral/rhythm-stage.js --beam-row-fork
node integral/rhythm-audit.js --beam-row-fork
node - <<'JS'
const assert=require('assert/strict')
const prior=require('./data/int-results/rhythm-beam-splice.json')
const current=require('./data/int-results/rhythm-beam-row-fork.json')
assert.deepEqual(current.report,prior.report)
assert.equal(current.sum.errors,0)
JS
node integral/beam-contact-audit.js --beam-row-fork
node - <<'JS'
const assert=require('assert/strict')
const {report}=require('./data/int-results/beam-row-fork.json')
const {records}=require('./data/int-results/beam-row-fork-contacts.json')
for(const {page,ref,stems} of report){
	const {relations:r}=require('./data/int-results/integral-beam-row-fork/'+page+'.json')
	const signal=r.signals.find(t=>t.proof?.ports&&t.proof.leaf!=null&&t.kind==='grindă-ambiguă')
	for(const [i,s] of stems.entries()){
		const record=records.find(t=>t.page===page&&t.key===s+':'+ref)
		assert(record.found)
		assert.equal(record.path==='connected',signal.proof.contact[i]==='joint')
	}
}
