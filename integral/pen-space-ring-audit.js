'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const ledger=process.argv.includes('--pen-ledger-ring')
const {candidates,apply}=require(ledger?'./pen-ledger-ring':'./pen-space-ring')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=ledger?['pen-space-ring','pen-ledger-ring']:['pen-bar-choice','pen-space-ring'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[],ledgerIds:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const counts={ledgers:e.ledgers.found,ledgerFP:e.ledgers.fp.length,heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			flags:e.flags.found,flagFP:e.flags.fp,dots:e.dots.found,dotFP:e.dots.fp,unverified:e.headStem.unverifiable}
		for(const [name,n] of Object.entries(counts))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	const [before,after]=stages.map(k=>voices(k,page))
	if(!ledger||!b.d.relations.signals.some(t=>t.source==='pen-ledger-ring'))assert.deepEqual(before,after)
	else{
		assert.equal(before.sides.length,after.sides.length)
		for(const [i,s] of before.sides.entries()){
			const t=after.sides[i]
			const extra=t.ids.slice(s.ids.length)
			assert.deepEqual(t.ids.slice(0,s.ids.length),s.ids)
			assert.deepEqual(t.events.slice(0,s.events.length),s.events)
			assert.deepEqual(t.bars,s.bars)
			assert.equal(t.staff,s.staff)
			const prior=t.options.filter(q=>q.picks.slice(s.ids.length).every(o=>o.reading==='unassigned'))
			assert.deepEqual(prior.map(q=>({...q,picks:q.picks.slice(0,s.ids.length)})),s.options)
			if(extra.length)assert(t.options.some(q=>q.picks.slice(s.ids.length).every(o=>o.reading!=='unassigned')))
		}
		for(const key of ['pairs','systems'])for(const [i,t] of before[key].entries()){
			assert.deepEqual(t.sides,after[key][i].sides)
			for(const field of ['mono','common'])for(const q of t[field])assert(after[key][i][field].some(u=>u.ticks===q.ticks))
		}
	}
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['beams','dots','flags'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['bars','stemBeam'])assert.equal(a.e[k].found??a.e[k].recalled,b.e[k].found??b.e[k].recalled)
	for(const k of ['heads','stems']){
		assert.deepEqual(a.e[k].fp,b.e[k].fp)
		for(const [id,ref] of a.trace[k])assert.equal(new Map(b.trace[k]).get(id),ref)
	}
	for(const k of ['headStem','stemBeam']){
		assert.equal(a.e[k].wrong,b.e[k].wrong)
		assert.equal(a.e[k].unverifiable,b.e[k].unverifiable)
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	}
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(b.e.ledgers.found,a.e.ledgers.found+proofs.reduce((n,p)=>n+(p.ledgers?.length||0),0))
	assert.deepEqual(b.e.ledgers.fp,a.e.ledgers.fp)
	for(const id of a.trace.ledgerIds)assert(b.trace.ledgerIds.includes(id))
	const model=read('score-'+stages[1]+'/'+page+'.fill')
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+proofs.length)
	const {byId}=require('../tools/muscima/mung').parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const p of proofs){
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.stroke===p.stroke))
		}
		apply(a.d,p)
		const r=a.d.relations,s=r.stems.at(-1),h=r.heads.at(-1)
		const head=byId.get(new Map(b.trace.heads).get(h.id)),stem=new Map(b.trace.stems).get(s.id)
		assert.equal(head.cls,'noteheadHalf')
		assert(head.out.includes(stem))
		if(ledger){
			assert.deepEqual(s.headPoint,[s.x1,s.y1])
			const refs=head.out.map(i=>byId.get(i)).filter(n=>n.cls==='legerLine')
			assert.equal(refs.length,p.ledgers.length)
			for(const n of refs){
				assert(!a.trace.ledgerIds.includes(n.id))
				assert(b.trace.ledgerIds.includes(n.id))
			}
		}else assert.equal(s.headPoint,null)
		assert.equal(h.duration,null)
		const event=b.ev.find(t=>t.stem===s.id)
		assert.equal(event.duration,null)
		if(ledger){
			assert(event.options.some(o=>o.reading==='unassigned'))
			assert(event.options.some(o=>o.hollow&&o.reading!=='unassigned'))
		}else assert(model.open.some(t=>t.reason==='detached-ring'&&t.ref===s.id))
		if(p.dot!==undefined){
			const m=a.d.res.graph.masses[p.dot]
			const dot=head.out.map(i=>byId.get(i)).find(n=>n.cls==='augmentationDot')
			const x=Math.round(m.x)-dot.left,y=Math.round(m.y)-dot.top
			assert(x>=0&&x<dot.w&&dot.mask[y*dot.w+x])
			assert.deepEqual(event.options.map(q=>q.d),[0,1])
		}
		found.push([page,head.id,stem,p.dot])
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev)assert.deepEqual(b.ev.find(q=>q.stem===t.stem),t)
}
console.log({totals,found})
