'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-flag-pair')
const {project}=require('./score-time-support')
const {compare}=require('./score-sequence-reference')
const {solveIntervals}=require('./score-time')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-flag-pair/',prior='score-pen-beam-end/'
const totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=['beam-end','flag-pair'].map((k,i)=>{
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
	const projection=project(b.m,b.v)
	const added=proofs.filter(p=>p.mass!=null).length
	const replaced=proofs.filter(p=>p.kind==='replace').length
	const retired=proofs.filter(p=>p.retire!=null).length
	const flags=proofs.length*2+retired
	for(const k of ['bars','ledgers','dots','beams'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','stems']){
		const map=new Map(b.trace[k])
		for(const [id,gtId] of a.trace[k])assert.equal(map.get(id),gtId)
	}
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain+added)
	assert.equal(b.e.heads.fp.length,a.e.heads.fp.length-retired)
	assert.equal(b.e.stems.found,a.e.stems.found+added+replaced)
	assert.equal(b.e.stems.fp.length,a.e.stems.fp.length-retired-replaced)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+added+replaced)
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.equal(b.e.stemBeam.wrong,a.e.stemBeam.wrong)
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled)
	assert.equal(b.e.flags.fp,a.e.flags.fp)
	for(const key of ['found','tp','stemOk','levelOk'])assert.equal(b.e.flags[key],a.e.flags[key]+flags)
	assert.deepEqual(a.trace.flagLinks,b.trace.flagLinks.slice(0,a.trace.flagLinks.length))
	for(const [id,flag,level] of b.trace.flagLinks.slice(a.trace.flagLinks.length)){
		const s=b.d.relations.stems.find(t=>t.id===id)
		const h=gt.byId.get(new Map(b.trace.heads).get(s.heads[0]))
		assert(h.out.includes(flag)&&h.out.includes(new Map(b.trace.stems).get(id)))
		assert(gt.byId.get(flag).cls.startsWith(level===1?'flag8th':'flag16th'))
	}
	for(const p of proofs){
		const v=im.v.slice()
		for(const k of p.edges)for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!candidates(a.d,{...im,v}).some(t=>t.edges.some(i=>p.edges.includes(i))))
		if(p.retire!=null||p.kind==='replace'){
			const id=p.retire??p.stem
			const saved=read(dir+page+'.retired').find(t=>t.source==='pen-beam-end'&&t.event.stem===id)
			assert.deepEqual(saved.event,read(prior+page+'.evidence').find(t=>t.stem===id))
		}
	}
	for(const p of proofs)apply(a.d,p)
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.m.vars){
		if(t.kind==='stem'&&proofs.some(p=>p.retire===t.ref))continue
		const q=b.m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.equal(q.duration,t.duration)
		for(const i of t.retained)assert(q.retained.some(j=>JSON.stringify(q.choices[j])===JSON.stringify(t.choices[i])))
	}
	for(const e of read(prior+page+'.time-support').events){
		if(e.kind==='stem'&&proofs.some(p=>p.retire===e.ref))continue
		const t=projection.events.find(q=>q.kind===e.kind&&q.ref===e.ref)
		assert.equal(t.duration,null)
		for(const k of e.ticks)assert(t.ticks.includes(k))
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
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
console.log(totals)
