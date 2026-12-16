'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {stages,name}=require('./beam-stages').select('row-lobe')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const [old,next]=stages.map(s=>read('joint-audit-'+s))
const proposals=read(name)
assert.deepEqual(old.duplicates,next.duplicates)
assert.equal(old.rows.length,next.rows.length)
let recovered=0
for(const [i,t] of old.rows.entries()){
	const u=next.rows[i]
	assert.equal(t.page,u.page)
	assert.deepEqual(t.members,u.members)
	if(t.status==='excluded'&&u.status==='covered'){
		assert(!t.distinctFits&&u.distinctFits)
		recovered++
	}else assert.deepEqual(t,u)
}
assert.equal(recovered,proposals.length)
for(const page of pages){
	const [a,b]=stages.map(s=>read('joint-rhythm-'+s+'/'+page))
	assert.equal(a.length,b.length)
	const [prior,changed]=stages.map(s=>read('integral-'+s+'/'+page).relations)
	const additions=changed.signals.slice(prior.signals.length)
	for(const [i,t] of a.entries()){
		const u=b[i],local=additions.filter(q=>q.stems.some(s=>t.members.includes(s)))
		if(!local.length){assert.deepEqual(t,u);continue}
		assert.deepEqual(t.members,u.members)
		assert.deepEqual(t.issues,u.issues)
		assert.deepEqual(t.sites,u.sites)
		assert.deepEqual(t.bars,u.bars)
		assert.deepEqual(t.branches.map(q=>q.counts),u.branches.map(q=>q.counts))
		for(const [j,v] of t.events.entries()){
			const w=u.events[j]
			assert.equal(w.duration,null)
			assert.equal(v.stem,w.stem)
			if(!local.some(q=>q.stems.includes(v.stem))){assert.deepEqual(v,w);continue}
			assert.deepEqual(w.options.filter(o=>!o.dots),v.options)
			assert(w.options.some(o=>o.dots===1))
		}
	}
}
console.log({recovered,previous:old.sum.covered,current:next.sum.covered})
