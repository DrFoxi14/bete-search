'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-beam-profile')
const {pixels}=require('./gap-mass')
const {project}=require('./score-time-support')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-beam-profile/',prior='score-pen-page-profile/'
const totals=[0,1].map(()=>({heads:0,fp:0,links:0,wrong:0,dots:0,dotFP:0}))
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['page','beam'].map((k,i)=>{
		const path='integral-pen-'+k+'-profile',trace={flagLinks:[],ledgerIds:[]}
		const e=evalPage(page,root+path,trace,{useInkPaths:true}),t=totals[i]
		t.heads+=e.heads.tpMain
		t.fp+=e.heads.fp.length
		t.links+=e.headStem.recalled
		t.wrong+=e.headStem.wrong
		t.dots+=e.dots.found
		t.dotFP+=e.dots.fp
		return {trace,e,d:read(path+'/'+page)}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),proofs=candidates(a.d,im)
	for(const k of ['stems','bars','ledgers','beams','stemBeam','flags'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['stems','flagLinks','ledgerIds'])assert.deepEqual(a.trace[k],b.trace[k])
	const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems)
	for(const [id,gt] of a.trace.heads)assert.equal(heads.get(id),gt)
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain+proofs.length)
	assert.equal(b.e.heads.fp.length,a.e.heads.fp.length-proofs.length)
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+proofs.length)
	assert.equal(b.e.dots.fp,a.e.dots.fp)
	assert.equal(b.e.dots.found,a.e.dots.found+proofs.filter(p=>p.kind==='row-mark').length)
	if(proofs.length){
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const r=a.d.relations
		assert.deepEqual(candidates({...a.d,relations:{...r,beams:[]}},im),[])
		for(const p of proofs){
			const m=a.d.res.graph.masses[p.mass],h=byId.get(heads.get(p.head)),v=im.v.slice()
			assert.equal(h.cls,'noteheadFull')
			assert(h.out.includes(stems.get(p.stem)))
			const hit=(n,q)=>maskAt(n,Math.round(q.x),Math.round(q.y))
			assert(hit(h,m))
			if(p.kind==='row-mark')assert(h.out.map(i=>byId.get(i)).some(n=>n.cls==='augmentationDot'&&hit(n,a.d.res.graph.masses[p.mark])))
			for(const [x,y] of pixels(m))v[y*im.width+x]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.mass===p.mass))
		}
		for(const p of proofs)apply(a.d,p)
		if(a.d.brain){
			assert(!a.d.priorBrain)
			a.d.priorBrain=a.d.brain
			delete a.d.brain
		}
	}
	assert.deepEqual(a.d,b.d)
	const m=read(dir+page+'.fill'),old=read(prior+page+'.fill')
	assert.equal(old.vars.length,m.vars.length)
	for(const t of old.vars){
		const q=m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.equal(q.duration,t.duration)
		if(q.kind!=='beam')assert.equal(q.duration,null)
		for(const i of t.retained)assert(q.retained.some(j=>JSON.stringify(q.choices[j])===JSON.stringify(t.choices[i])))
	}
	const projection=project(m,read(dir+page+'.voices'))
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
console.log(totals)
