'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-beam-end')
const rests=require('./pen-rest-three-rows')
const {project}=require('./score-time-support')
const {compare}=require('./score-sequence-reference')
const {solveIntervals}=require('./score-time')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-beam-end/',prior='score-pen-row-events/'
const totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=['row-events','beam-end'].map((k,i)=>{
		const path='integral-pen-'+k,trace={flagLinks:[]},base='score-pen-'+k+'/'+page
		const e=evalPage(page,root+path,trace,{useInkPaths:true}),d=read(path+'/'+page)
		const m=read(base+'.fill'),v=read(base+'.voices')
		const checks=compare(d,trace,gt,m,v,read(base+'.ordered'))
		for(const [key,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			links:e.headStem.recalled,wrong:e.headStem.wrong,flags:e.flags.found,flagFP:e.flags.fp,beams:e.beams.found,beamFP:e.beams.fp.length,
			contacts:e.stemBeam.recalled,contactErrors:e.stemBeam.wrong,matchedSides:checks.filter(t=>t.matches.length).length}))
			totals[i][key]=(totals[i][key]||0)+n
		return {trace,e,d,m,v,checks}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),proofs=candidates(a.d,im)
	for(const k of ['bars','ledgers','dots'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','stems','flagLinks'])assert.deepEqual(a.trace[k],b.trace[k])
	for(const [i,ids] of a.trace.beams)assert.deepEqual(new Map(b.trace.beams).get(i),ids)
	assert.equal(b.e.flags.fp,a.e.flags.fp-2*proofs.length)
	assert.equal(b.e.stems.fp.length,a.e.stems.fp.length-proofs.length)
	assert.equal(b.e.heads.fp.length,a.e.heads.fp.length-proofs.length)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+proofs.length)
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.equal(b.e.stemBeam.wrong,a.e.stemBeam.wrong)
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled+4*proofs.length)
	assert.equal(b.e.beams.found,a.e.beams.found+2*proofs.length)
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	for(const p of proofs){
		const h=gt.byId.get(new Map(b.trace.heads).get(p.head))
		assert(h.out.includes(new Map(b.trace.stems).get(p.outer)))
		const glyph=gt.nodes.filter(n=>n.cls.startsWith('accidental')&&p.glyph.every(k=>a.d.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
		assert.equal(glyph.length,1)
		assert(h.out.includes(glyph[0].id))
		for(const k of p.arms){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.parent===p.parent))
		}
		const saved=read(dir+page+'.retired').find(t=>t.source==='pen-row-events'&&t.beam===p.parent)
		assert.deepEqual(saved.events,read(prior+page+'.evidence').filter(t=>[p.outer,p.middle,p.sign].includes(t.stem)))
		assert(b.m.assumptions.includes('alternative-beam-end'))
	}
	const forks=rests.candidates(a.d,im)
	for(const p of forks){
		const hits=gt.nodes.filter(n=>n.cls.startsWith('rest')&&p.edges.every(k=>a.d.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
		assert.equal(hits.length,1)
		assert.equal(hits[0].cls,'rest8th')
		const v=im.v.slice()
		for(const k of p.edges)for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!rests.candidates(a.d,{...im,v}).some(t=>t.edges.some(i=>p.edges.includes(i))))
	}
	for(const p of proofs)apply(a.d,p)
	for(const p of forks){
		rests.apply(a.d,p)
		const t=b.m.vars.find(t=>t.kind==='rest'&&t.ref===a.d.relations.symbols.at(-1).id)
		assert.deepEqual(t.retained.map(i=>t.choices[i].reading),['rest','unassigned'])
		assert.equal(t.duration,null)
	}
	if((proofs.length||forks.length)&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.m.vars){
		if(proofs.some(p=>t.kind==='beam'?t.ref===p.parent:t.kind==='stem'&&[p.outer,p.sign,p.middle].includes(t.ref)))continue
		const q=b.m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.deepEqual(q.choices,t.choices)
		assert.deepEqual(q.retained,t.retained)
	}
	for(const t of a.checks)for(const match of t.matches){
		const next=b.checks.find(q=>q.staff===t.staff&&q.bars.join()===t.bars.join())
		assert(next.matches.some(u=>u.staff===match.staff&&u.ids.join()===match.ids.join()&&u.ticks===match.ticks))
	}
	const joint=[]
	for(const [id,system] of b.v.systems.entries()){
		const active=b.checks.filter(t=>system.sides.includes(t.side)&&t.matches.length)
		if(!active.length)continue
		const chain=b.v.timeline.chains.find(c=>c.ids.includes(id))
		const sides=b.v.sides.map((s,i)=>{
			const check=active.find(t=>t.side===i)
			return check?{...s,options:check.matches.map(t=>s.options[t.option])}:s
		})
		const solutions=solveIntervals({...b.v,sides},chain.ids,chain.links)
		joint.push({bars:system.bars,staves:active.map(t=>t.staff),solutions:solutions.length})
	}
	if(proofs.length){
		console.log(page,joint)
		for(const p of proofs)assert(joint.some(t=>t.staves.includes(p.staff)&&t.solutions>0))
	}
	fs.writeFileSync(root+dir+page+'.sequence-check.json',JSON.stringify({checks:b.checks,joint}))
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(project(b.m,b.v)))
}
console.log(totals)
