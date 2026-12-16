'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const stage=process.argv[2]
assert(['pen-shared-axis','pen-axis-hook'].includes(stage))
const hook=stage==='pen-axis-hook'
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={groups:0,interruptions:0}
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
	const [old,current]=scores(page+'.evidence'),r=b.relations
	for(const useInkPaths of [false,true]){
		const traces=[{},{}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems),B=new Map(traces[1].beams)
		for(const [id,ref] of traces[0].heads)assert.equal(H.get(id),ref)
		for(const [id,refs] of traces[0].beams)assert.deepEqual(B.get(id),refs)
		for(const [id,ref] of traces[0].stems){
			const p=proofs.find(t=>t.extra===id)
			assert.equal(S.get(p?p.stem:id),ref)
		}
		assert.deepEqual(before.heads.fp.filter(t=>hook||!proofs.some(p=>p.head===t.id)),after.heads.fp)
		assert.deepEqual(before.beams.fp,after.beams.fp)
		assert.deepEqual(before.stems.fp,after.stems.fp)
		assert.deepEqual(before.flags.foundIds,after.flags.foundIds)
		assert.equal(before.flags.fp-(hook?0:proofs.length),after.flags.fp)
		for(const key of before.stemBeam.foundIds)assert(after.stemBeam.foundIds.includes(key))
		for(const p of proofs){
			const n=byId.get(H.get(p.head)),s=r.stems.find(t=>t.id===p.stem),h=r.heads.find(t=>t.id===p.head)
			assert(maskAt(n,Math.round(h.x),Math.round(h.y)))
			assert(n.out.includes(S.get(s.id)))
			const event=current.find(t=>t.stem===s.id)
			assert.equal(event.duration,null)
			if(!hook){
				assert.equal(before.stems.dup-after.stems.dup,proofs.length)
				assert(before.heads.fn.some(t=>t.id===n.id))
				for(const id of [p.stem,p.extra,p.partner])assert.deepEqual(event.priorSplit.events.find(t=>t.stem===id),old.find(t=>t.stem===id))
				assert(!current.some(t=>t.stem===p.extra))
			}else{
				assert.equal(s.beamCount,n.out.filter(i=>byId.get(i).cls==='beam').length)
				assert(event.options.some(o=>o.count===s.beamCount&&!o.d&&!o.flag&&!o.hollow&&!o.syncExcluded))
			}
			for(const id of s.beams){
				const refs=B.get(id)
				assert.equal(refs.length,1)
				assert(after.beams.foundIds.includes(refs[0]))
				for(const i of r.beams.find(q=>q.id===id).stems){
					const owner=r.stems.find(t=>t.id===i)
					assert(owner.heads.some(j=>{
						const head=byId.get(H.get(j))
						return head?.out.includes(S.get(i))&&head.out.includes(refs[0])
					}))
					assert(after.stemBeam.foundIds.includes(S.get(i)+':'+refs[0]))
				}
			}
			console.log(page,useInkPaths,n.id,S.get(s.id),s.beams.flatMap(i=>B.get(i)))
		}
	}
	for(const p of proofs){
		for(const i of hook?[p.edge]:p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges.find(e=>e.id===i).points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			counts.interruptions++
		}
		apply(a,p)
		counts.groups++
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
