'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {snapshot,compare}=require('./score-header-review')
const read=(stage,k)=>JSON.parse(fs.readFileSync('data/int-results/score-pen-'+stage+'/'+k+'.json'))
const prefix=process.argv.includes('--prefix')
const stages=prefix?['clef-column','prefix-profile']:['detached-conflict','clef-column']
const reports=stages.map(k=>read(k,'system-bars-local-audit').reports)
const stats={pages:0,changed:0,local:[0,0],parallel:[0,0],uniform:[0,0]}
for(const page of pages){
	const [a,b]=stages.map(k=>snapshot(read(k,page+'.fill'),read(k,page+'.systemBars').model))
	const signals=JSON.parse(fs.readFileSync('data/int-results/integral-pen-prefix-profile/'+page+'.json')).relations.signals
	const delta=compare(a,b,signals,prefix?['pen-prefix-profile']:undefined)
	const saved=process.argv.includes('--preview')?undefined:read('level-projection',page+'.review')[prefix?'prefix':'header']
	if(!process.argv.includes('--preview'))assert.deepEqual(saved,delta.stems.length?delta:undefined)
	stats.pages++
	stats.changed+=delta.intervals.length
	const same=(q,t)=>q.staff===t.staff&&q.bars.join()===t.bars.join()
	for(const q of reports[1].filter(t=>t.page===page)){
		const prior=reports[0].find(t=>t.page===page&&same(q,t))
		const interval=delta.intervals.find(t=>same(q,t))
		for(const mode of ['local','parallel','uniform']){
			if(prior?.[mode].readings!==q[mode].readings)assert(interval?.changed.includes(mode))
			const unique=q[mode].readings===1&&prior?.[mode].readings!==1
			assert.equal(interval?.uniqueAfterOnly.includes(mode)??false,unique)
			if(unique)stats[mode][Number(q[mode].hit)]++
		}
	}
	for(const t of delta.intervals)console.log(page,t.staff,t.bars,t.removed,t.changed,t.uniqueAfterOnly)
}
assert.equal(stats.pages,15)
console.log(stats)
