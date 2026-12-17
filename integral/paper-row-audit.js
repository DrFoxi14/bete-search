'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {review}=require('./paper-row')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const counts={pages:0,proposed:0,verified:0,new:0,refined:0,already:0,unknown:0,conflicts:0,cuts:0,prior:0,divider:0,comparable:0,multiplePartners:0,chordPairs:0,verifiedPairs:0,narrowerPairs:0,uniquePairs:0}
for(const page of pages){
	const input=read(src+'/'+page),saved=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const prior=saved.contactPosition,snapshot=JSON.stringify([input,prior])
	const result=review(input,im,prior)
	assert(result.conditional&&!result.reconstructed)
	assert.equal(snapshot,JSON.stringify([input,prior]))
	assert.deepEqual(ink,im.v)
	counts.conflicts+=result.conflicts.length
	assert(!result.chordOrder.groups.some(t=>t.conflict))
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const opened={...im,v:im.v.slice()}
	for(const t of result.proposals){
		counts.proposed++
		if(t.divider!==undefined)counts.divider++
		if(t.pairs.length>1)counts.multiplePartners++
		const f=input.res.graph.faces.find(f=>f.id===t.face)
		const [y,x]=f.runs[0],k=y*im.width+x-1
		assert(im.v[k])
		opened.v[k]=0
	}
	const cut=review(input,opened,prior)
	for(const t of result.proposals){
		assert(!cut.proposals.some(p=>p.head===t.head))
		counts.cuts++
	}
	const positions=new Map()
	for(const h of input.relations.heads){
		const p=result.proposals.find(t=>t.head===h.id),old=prior.heads.find(t=>t.head===h.id)
		const n=byId.get(mapping.get(h.id))
		const st=ev.clefTruth.find(s=>s.staff===h.staff&&s.strict&&n?.out.includes(s.gt))
		const cells=st?byId.get(st.gt).out.map(i=>byId.get(i)):[]
		const index=cls=>cells.filter(p=>p.cls===cls).sort((a,b)=>a.top-b.top).findIndex(p=>n.out.includes(p.id))
		const row=index('staffLine'),space=index('staffSpace')
		if(row===-1&&space===-1){if(p)counts.unknown++;continue}
		counts.comparable++
		const truth=row!==-1?row*2:space*2-1
		positions.set(h.id,truth)
		if(old?.indices.length===1){assert.equal(old.indices[0],truth);counts.prior++}
		for(const group of result.chordOrder.groups){
			const i=group.heads.indexOf(h.id)
			if(i>=0)assert(group.values[i].includes(truth))
		}
		if(!p)continue
		assert.equal(p.index,truth,page+'/'+h.id)
		counts.verified++
		counts[!old?'new':old.indices.length===1?'already':'refined']++
	}
	for(const group of result.chordOrder.groups){
		const before=saved.chordOrder.groups.find(t=>t.stem===group.stem)
		for(const {i,j,deltas} of group.pairs){
			const a=group.heads[i],b=group.heads[j]
			counts.chordPairs++
			if(!positions.has(a)||!positions.has(b))continue
			counts.verifiedPairs++
			assert(deltas.includes(positions.get(b)-positions.get(a)))
			const old=before?.pairs.find(t=>before.heads[t.i]===a&&before.heads[t.j]===b)
			if(old&&deltas.length<old.deltas.length)counts.narrowerPairs++
			if(deltas.length===1)counts.uniquePairs++
		}
	}
	counts.pages++
}
console.log(counts)
assert.equal(counts.pages,pages.length)
assert.equal(counts.verified,counts.proposed)
assert(counts.new+counts.refined>0)
