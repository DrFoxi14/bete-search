'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {review,paths,branch}=require('./score-beam-interior')
const root='data/int-results/',dir=root+'integral-paired-tails'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const totals={pages:0,paths:0,matched:0,inside:0,insideMatched:0,conditional:0,newPairs:0,ambiguousHeads:0,derived:0,missing:0,missingOverlap:0,foundOverlap:0}
const reports=[]
for(const page of pages){
	const input=read(dir+'/'+page),prior=JSON.stringify(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const trial=review(input,im)
	assert.deepEqual(trial,read(root+'score-pen-row-contact/'+page+'.review').beamInterior)
	assert(trial.conditional&&!trial.reconstructed)
	const candidates=paths(input,im)
	const trace={},e=evalPage(page,dir,trace,{useInkPaths:true})
	const S=new Map(trace.stems),B=new Map(trace.beams)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const found=new Set(e.stemBeam.foundIds),all=new Set(),cross=new Set(),added=new Set()
	for(const h of nodes.filter(n=>n.cls.startsWith('notehead'))){
		const stems=h.out.filter(i=>byId.get(i).cls==='stem'),beams=h.out.filter(i=>byId.get(i).cls==='beam')
		const multi=stems.length>1&&beams.length>1
		if(multi)totals.ambiguousHeads++
		for(const s of stems)for(const b of beams){
			all.add(s+':'+b)
			if(multi)cross.add(s+':'+b)
		}
	}
	const ambiguous=[]
	for(const key of cross){
		const [s,b]=key.split(':').map(i=>byId.get(Number(i)))
		const overlap=s.mask.some((v,i)=>v&&maskAt(b,s.left+i%s.w,s.top+Math.floor(i/s.w)))
		ambiguous.push({key,found:found.has(key),overlap})
		totals.derived++
		if(!found.has(key))totals.missing++
		if(overlap)totals[found.has(key)?'foundOverlap':'missingOverlap']++
	}
	const observations=[]
	for(const q of candidates){
		const hits=(B.get(q.beam)||[]).map(b=>S.get(q.stem)+':'+b).filter(k=>all.has(k))
		const contact=trial.contacts.find(t=>t.stem===q.stem&&t.beam===q.beam)
		totals.paths++
		if(hits.length)totals.matched++
		if(q.interior){
			totals.inside++
			if(hits.length)totals.insideMatched++
		}
		if(contact){
			const r=branch(input,q).relations
			assert.deepEqual(r.links.beamStem.slice(0,-1),input.relations.links.beamStem)
			assert(!contact.assigned&&contact.support.every(t=>t.connected&&t.omitted))
			assert(hits.length)
			for(const k of hits)if(!found.has(k))added.add(k)
			totals.conditional++
		}
		observations.push({...q,hits,conditional:!!contact})
	}
	assert.equal(JSON.stringify(input)===prior,true)
	assert.deepEqual(im.v,ink)
	totals.pages++
	totals.newPairs+=added.size
	reports.push({page,observations,ambiguous,added:[...added]})
}
console.log(totals)
fs.writeFileSync(root+'beam-interior-review.json',JSON.stringify({totals,reports}))
