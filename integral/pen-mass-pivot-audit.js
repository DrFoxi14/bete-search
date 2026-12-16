'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-mass-pivot')
const root='data/int-results/',stages=['pen-open-cell','pen-mass-pivot']
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const [before,after]=stages.map(k=>read('integral-'+k+'/ladder').rows)
assert.equal(before.length,after.length)
const changes=[]
for(const [i,row] of before.entries()){
	const {missing,...key}=row
	const {missing:next,...now}=after[i]
	assert.deepEqual(key,now)
	if(next.length)assert.deepEqual(next,missing)
	else if(missing.length){
		assert.deepEqual(missing,['head'])
		assert.equal(key.kind,'pair')
		changes.push(key)
	}
}
const totals=stages.map(()=>({})),inventory=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const dir=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,dir,trace,{useInkPaths:true})
		const measures={heads:e.heads.tpMain,headFP:e.heads.fp.length,hs:e.headStem.recalled,wrongHS:e.headStem.wrong,
			beams:e.beams.found,beamFP:e.beams.fp.length,links:e.stemBeam.recalled,wrong:e.stemBeam.wrong,
			flags:e.flags.found,flagFP:e.flags.fp}
		for(const [name,n] of Object.entries(measures))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence')}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(proofs.length,changes.filter(t=>t.page===page).length)
	for(const k of ['stems','bars','dots','ledgers'])assert.deepEqual(b.e[k],a.e[k])
	for(const k of ['beams','headStem','stemBeam','flags'])for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	for(const [i,j] of a.trace.heads)assert.equal(new Map(b.trace.heads).get(i),j)
	assert.deepEqual(a.trace.flagLinks,b.trace.flagLinks)
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain+proofs.length)
	assert.equal(b.e.heads.fp.length,a.e.heads.fp.length-proofs.length)
	assert.equal(b.e.beams.found,a.e.beams.found+proofs.length)
	assert.deepEqual(b.e.beams.fp,a.e.beams.fp)
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled+2*proofs.length)
	assert.equal(b.e.stemBeam.wrong,a.e.stemBeam.wrong)
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+proofs.length)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems),beams=new Map(b.trace.beams)
	const m=read('score-pen-mass-pivot/'+page+'.fill')
	for(const p of proofs){
		const gt=byId.get(heads.get(p.head))
		assert(maskAt(gt,Math.round(p.anchor.x),Math.round(p.anchor.y)))
		assert(changes.some(t=>t.page===page&&t.heads.includes(gt.id)))
		for(const edge of [...p.edges,...(p.anchor.edges||[])]){
			const copy=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[edge].points)copy[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v:copy}).some(q=>q.line===p.line))
		}
		const copy=im.v.slice()
		for(const [y,l,z] of a.d.res.graph.masses[p.pivot].runs)copy.fill(0,y*im.width+l,y*im.width+z+1)
		assert(!candidates(a.d,{...im,v:copy}).some(q=>q.line===p.line))
		apply(a.d,p)
		for(const id of p.stems){
			const v=m.vars.find(t=>t.kind==='stem'&&t.ref===id)
			assert.equal(v.duration,null)
			assert(m.open.some(t=>t.reason==='open-bridge'&&t.ref===id))
			for(const n of [0,1])assert(v.retained.some(i=>v.choices[i].count===n))
		}
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		if(proofs.some(p=>p.stems[0]===t.stem))assert.deepEqual(u.priorAnchor.event,t)
		else for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
	// Inverse inventory. Require the predicted beam to have precisely
	// two stems, each with a single head and no other registered beam.
	const r=b.d.relations
	for(const beam of r.beams){
		if(beam.stems.length!==2||new Set(beam.stems).size!==2)continue
		const ss=beam.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==beam.id))continue
		const hs=ss.map(s=>s.heads[0])
		if(hs[0]===hs[1]||hs.some(i=>r.heads.find(h=>h.id===i)?.stems.length!==1))continue
		const refs=beams.get(beam.id)||[]
		const related=refs.filter(k=>ss.every((s,j)=>{
			const h=byId.get(heads.get(hs[j]))
			return h?.out.includes(k)&&h.out.includes(stems.get(s.id))
		}))
		const pair=after.find(q=>q.page===page&&q.kind==='pair'&&related.includes(q.extra))
		const options=ss.map(s=>b.ev.find(t=>t.stem===s.id).options)
		const eligible=options.every(a=>a.some(t=>t.count===1&&!t.hollow&&!t.flag))
		inventory.push({page,beam:beam.id,stems:beam.stems,heads:hs,eligible,related,pair:pair?.extra})
	}
}
const summary={inventory:inventory.length,linked:inventory.filter(t=>t.related.length).length,
	simple:new Set(inventory.filter(t=>t.pair!==undefined).map(t=>t.page+'/'+t.pair)).size,
	eligible:inventory.filter(t=>t.eligible).length,eligibleSimple:inventory.filter(t=>t.eligible&&t.pair!==undefined).length}
fs.writeFileSync(root+'integral-pen-mass-pivot/inverse.json',JSON.stringify({summary,inventory},null,'\t'))
console.log({totals,recovered:changes.length,summary})
