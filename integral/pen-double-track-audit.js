'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-double-track')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=['pen-shared-voices','pen-double-track'],totals=[{},{}],groups=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const measures={heads:e.heads.tpMain,headFP:e.heads.fp.length,beams:e.beams.found,beamFP:e.beams.fp.length,
			links:e.stemBeam.recalled,wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [name,n] of Object.entries(measures))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	assert.deepEqual(voices(stages[0],page),voices(stages[1],page))
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['stems','bars','dots','ledgers','flags'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','stems','flagLinks'])assert.deepEqual(a.trace[k],b.trace[k])
	for(const k of ['headStem','stemBeam','beams'])for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	for(const k of ['headStem','stemBeam']){
		assert.equal(a.e[k].wrong,b.e[k].wrong)
		assert(b.e[k].unverifiable<=a.e[k].unverifiable)
	}
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(b.e.heads.fp.length,a.e.heads.fp.length-proofs.length)
	const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems),beams=new Map(b.trace.beams)
	for(const p of proofs){
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const r=b.d.relations
		const routes=p.lines.map(k=>r.beams.find(t=>t.lineId===k))
		const refs=routes.flatMap(t=>beams.get(t.id))
		assert.equal(new Set(refs).size,2)
		assert(refs.every(id=>b.e.beams.foundIds.includes(id)))
		assert(a.e.heads.fp.some(h=>h.id===p.head&&refs.includes(h.gt)))
		for(const k of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.beam===p.beam))
		}
		const vars=read('score-pen-double-track/'+page+'.fill')
		const bid=routes.map(t=>vars.vars.findIndex(v=>v.kind==='beam'&&v.ref===t.id))
		const rows=vars.rows.filter(t=>t.kind==='incidence'&&p.stems.includes(t.stem))
		assert.equal(rows.length,p.stems.length)
		const variants=[]
		for(const i of vars.vars[bid[0]].retained)for(const j of vars.vars[bid[1]].retained){
			const picks=new Map([[bid[0],i],[bid[1],j]])
			const counts=rows.map(row=>{
				const id=row.terms[0].id,v=vars.vars[id]
				return v.retained.filter(k=>{
					picks.set(id,k)
					return row.terms.reduce((s,t)=>s+BigInt(t.values[picks.get(t.id)]),0n)===BigInt(row.target)
				}).map(k=>v.choices[k].count)
			})
			if(counts.every(q=>q.length))variants.push(counts.map(q=>q.join()).join())
		}
		assert.deepEqual(variants,[1,1,2].map(n=>p.stems.map(()=>n).join()))
		for(const id of p.stems){
			const s=r.stems.find(t=>t.id===id)
			assert.equal(s.heads.length,1)
			const h=byId.get(heads.get(s.heads[0]))
			assert(h.out.includes(stems.get(id))&&refs.every(i=>h.out.includes(i)))
			assert.equal(r.heads.find(q=>q.id===s.heads[0]).duration,null)
		}
		groups.push({page,refs,stems:p.stems,variants})
		apply(a.d,p)
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		if(proofs.some(p=>p.stems.includes(t.stem)))assert.deepEqual(u.priorGroup.event,t)
		else for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
console.log(JSON.stringify({totals,groups}))
