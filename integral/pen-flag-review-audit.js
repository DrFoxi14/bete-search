'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-flag-review')
const {project}=require('./score-time-support')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-flag-review/',prior='score-pen-beam-profile/'
const totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['beam-profile','flag-review'].map((k,i)=>{
		const path='integral-pen-'+k,trace={flagLinks:[],flagMisses:[]}
		const e=evalPage(page,root+path,trace,{useInkPaths:true})
		for(const key of ['found','fp','stemOk','levelOk'])totals[i][key]=(totals[i][key]||0)+e.flags[key]
		return {trace,e,d:read(path+'/'+page)}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),proofs=candidates(a.d,im)
	const nested=proofs.filter(p=>p.contact==='nested')
	for(const k of ['heads','headStem','stems','bars','ledgers','beams','stemBeam','dots'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','stems','flagMisses'])assert.deepEqual(a.trace[k],b.trace[k])
	assert.equal(b.e.flags.fp,a.e.flags.fp)
	for(const k of ['found','tp','stemOk'])assert.equal(b.e.flags[k],a.e.flags[k]+proofs.length)
	assert.equal(b.e.flags.levelOk,a.e.flags.levelOk+proofs.length+nested.length)
	const expected=a.trace.flagLinks.map(([id,f,k])=>[id,f,nested.some(p=>p.stem===id)?2:k])
	assert.deepEqual(b.trace.flagLinks.slice(0,expected.length),expected)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems)
	for(const [i,p] of proofs.entries()){
		const [stem,flag,level]=b.trace.flagLinks[expected.length+i]
		assert.equal(stem,p.stem)
		assert.equal(level,1)
		const h=byId.get(heads.get(p.head))
		assert(h.out.includes(stems.get(stem))&&h.out.includes(flag))
		assert(byId.get(flag).cls.startsWith('flag8th'))
		if(p.contact==='nested')assert(expected.some(([s,f,k])=>s===stem&&h.out.includes(f)&&k===2&&byId.get(f).cls.startsWith('flag16th')))
		const v=im.v.slice()
		for(const k of p.edges.slice(-2))for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!candidates(a.d,{...im,v}).some(t=>t.stem===stem))
	}
	for(const p of proofs)apply(a.d,p)
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	const m=read(dir+page+'.fill'),old=read(prior+page+'.fill')
	assert.equal(old.vars.length,m.vars.length)
	for(const t of old.vars){
		const q=m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.equal(q.duration,t.duration)
		for(const i of t.retained)assert(q.retained.some(j=>JSON.stringify(q.choices[j])===JSON.stringify(t.choices[i])))
	}
	const voices=read(dir+page+'.voices'),projection=project(m,voices)
	for(const p of proofs){
		const t=m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert.equal(t.duration,null)
		const marks=byId.get(heads.get(p.head)).out.map(id=>byId.get(id).cls)
		assert(t.retained.some(i=>t.choices[i].flag===marks.filter(c=>c.startsWith('flag')).length&&
			t.choices[i].d===marks.filter(c=>c==='augmentationDot').length))
	}
	for(const e of read(prior+page+'.time-support').events){
		const q=projection.events.find(t=>t.kind===e.kind&&t.ref===e.ref)
		assert.equal(q.duration,null)
		for(const k of e.ticks)assert(q.ticks.includes(k))
	}
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
console.log(totals)
