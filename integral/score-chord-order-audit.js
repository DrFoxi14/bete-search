'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {review}=require('./score-chord-order')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const totals={pages:0,groups:0,partial:0,conflicts:0,reduced:0,newSingles:0,
	pairs:0,verified:0,orderedBefore:0,unique:0,unverified:0}
for(const page of pages){
	const {relations:r}=read(src+'/'+page),saved=read(root+'score-pen-row-contact/'+page+'.review')
	const position=saved.contactPosition,original=JSON.stringify(position),q=review(r,position)
	assert.equal(JSON.stringify(position),original)
	assert.deepEqual(q,saved.chordOrder)
	assert(q.conditional&&!q.reconstructed)
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const group of q.groups){
		totals.groups++
		if(group.partial)totals.partial++
		if(group.conflict){totals.conflicts++;continue}
		const truth=[]
		for(const [i,id] of group.heads.entries()){
			const indices=position.heads.find(t=>t.head===id).indices
			const values=group.values[i]
			assert(values.length&&values.every(x=>indices.includes(x)))
			const n=byId.get(mapping.get(id))
			const st=ev.clefTruth.find(s=>s.staff===group.staff&&s.strict&&n?.out.includes(s.gt))
			if(!st)continue
			const cells=byId.get(st.gt).out.map(i=>byId.get(i))
			const index=cls=>cells.filter(p=>p.cls===cls).sort((a,b)=>a.top-b.top).findIndex(p=>n.out.includes(p.id))
			const row=index('staffLine'),space=index('staffSpace')
			if(row===-1&&space===-1)continue
			truth[i]=row!==-1?row*2:space*2-1
			assert(values.includes(truth[i]))
			if(values.length<indices.length){
				totals.reduced++
				if(values.length===1)totals.newSingles++
			}
		}
		for(const {i,j,deltas} of group.pairs){
			totals.pairs++
			const prior=position.chords.find(t=>t.stem===group.stem&&t.heads.includes(group.heads[i])&&t.heads.includes(group.heads[j]))
			const sign=prior.heads[0]===group.heads[i]?-1:1
			assert(deltas.length&&deltas.every(v=>v>0&&prior.deltas.includes(v*sign)))
			if(truth[i]===undefined||truth[j]===undefined){totals.unverified++;continue}
			assert(deltas.includes(truth[j]-truth[i]))
			totals.verified++
			if(prior.deltas.every(x=>x*sign>0))totals.orderedBefore++
			if(deltas.length===1)totals.unique++
		}
	}
	totals.pages++
}
console.log(totals)
