'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const stage=process.argv[2]
assert(['pen-beam-interior','pen-beam-return','pen-row-pivot','pen-ledger-pivot'].includes(stage))
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={heads:0,interruptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [old,current]=scores(page+'.evidence')
	for(const useInkPaths of [false,true]){
		const traces=[{ledgerIds:[]},{ledgerIds:[]}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems),B=new Map(traces[1].beams)
		for(const [id,ref] of traces[0].heads)assert.equal(H.get(id),ref)
		assert.deepEqual(traces[0].stems,traces[1].stems)
		for(const [id,refs] of traces[0].beams)assert.deepEqual(B.get(id),refs)
		assert.deepEqual(before.beams.fp,after.beams.fp)
		assert.deepEqual(before.heads.fp.filter(t=>!proofs.some(p=>p.head===t.id)),after.heads.fp)
		assert.equal(before.flags.fp-proofs.length,after.flags.fp)
		assert.deepEqual(before.flags.foundIds,after.flags.foundIds)
		for(const p of proofs){
			const n=byId.get(H.get(p.head)),refs=B.get(p.beam)
			assert(maskAt(n,Math.round(p.x),Math.round(p.y)))
			assert(before.heads.fn.some(t=>t.id===n.id)&&before.heads.fp.some(t=>t.id===p.head))
			assert(n.out.includes(S.get(p.stem)))
			let key=S.get(p.stem)
			if(p.beam!==undefined){
				const group=b.relations.beams.find(t=>t.id===p.beam).stems
				assert.equal(group[p.index],p.stem)
				const common=refs.filter(ref=>group.every(id=>b.relations.stems.find(s=>s.id===id).heads.some(h=>{
					const head=byId.get(H.get(h))
					return head?.out.includes(S.get(id))&&head.out.includes(ref)
				})))
				assert.equal(common.length,1)
				key=S.get(p.stem)+':'+common[0]
				assert(!before.stemBeam.foundIds.includes(key)&&after.stemBeam.foundIds.includes(key))
			}else{
				assert(!n.out.some(i=>byId.get(i).cls==='beam'))
				assert.deepEqual(traces[0].beams,traces[1].beams)
			}
			if(p.lines){
				const staff=after.clefTruth.find(t=>t.staff===p.staff)
				assert(staff.strict&&n.out.includes(staff.gt))
				const gained=traces[1].ledgerIds.filter(i=>!traces[0].ledgerIds.includes(i))
				assert.equal(gained.length,p.lines.length)
				assert(gained.every(i=>n.out.includes(i)))
				assert.deepEqual(before.ledgers.fp,after.ledgers.fp)
				const model=read('score-'+stage+'/'+page)
				for(const id of p.staves)assert(model.open.some(t=>t.reason==='open-anchor'&&t.staff===id&&t.ref===p.stem))
			}
			const event=current.find(e=>e.stem===p.stem)
			assert.deepEqual(event.priorAnchor.event,old.find(e=>e.stem===p.stem))
			if(p.hook!==undefined){
				const extra=b.relations.beams.find(t=>t.lineIds.includes(p.hook))
				assert.deepEqual(extra.stems,[p.stem])
				const ids=B.get(extra.id)
				assert.equal(ids.length,1)
				assert(!refs.includes(ids[0])&&n.out.includes(ids[0]))
				assert(after.stemBeam.foundIds.includes(S.get(p.stem)+':'+ids[0]))
			}
			const count=p.beam===undefined?0:p.hook===undefined?1:2
			assert(event.options.some(o=>o.count===count&&!o.hollow&&!o.flag&&!o.d&&!o.syncExcluded))
			assert.equal(event.duration,null)
			console.log(page,useInkPaths,n.id,key)
		}
	}
	for(const p of proofs){
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges.find(e=>e.id===i).points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			counts.interruptions++
		}
		apply(a,p)
		counts.heads++
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-','flag-trial-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
console.log(counts)
