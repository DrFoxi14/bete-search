'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {isDeepStrictEqual:same}=require('node:util')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-return-rail')
const stages=require('./pen-flag-stages').pair('pen-return-rail')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const counts={pages:0,notes:0,rests:0,cuts:0}
const types={restHalf:2,restWhole:4}
assert.equal(pages.length,15)
for(const page of pages){
	counts.pages++
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ps=candidates(a,im)
	if(!ps.length){
		assert(same(a,b),page)
		continue
	}
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const m=read('score-'+stages[1]+'/'+page+'.fill')
	const seen=new Set()
	for(const p of ps){
		for(const id of [...p.edges,...(p.ports||[]).flat()]){
			const pts=a.res.graph.edges[id].points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=x+y*im.width,old=im.v[k]
			im.v[k]=0
			assert(!candidates(a,im).some(q=>q.mass===p.mass&&q.flag===p.flag),page+'/'+id)
			im.v[k]=old
			counts.cuts++
		}
		apply(a,p)
		const t=a.relations.signals.at(-1)
		if(p.mass!==undefined){
			const mass=a.res.graph.masses[p.mass]
			const hits=nodes.filter(n=>n.cls.startsWith('rest')&&mass.lobes.every(z=>maskAt(n,Math.round(z.x),Math.round(z.y))))
			assert.equal(hits.length,1)
			assert(types[hits[0].cls])
			assert(!seen.has(hits[0].id))
			seen.add(hits[0].id)
			const v=m.vars.find(v=>v.kind==='rest'&&v.ref===t.symbol)
			assert(v.retained.some(i=>v.choices[i].reading==='unassigned'))
			for(const units of Object.values(types))assert(v.retained.some(i=>v.choices[i].restUnits===units))
			console.log(page,p.staff,hits[0].cls,v.ref)
			counts.rests++
		}else counts.notes++
		for(const useInkPaths of [false,true]){
			const trace={flagLinks:[]}
			const e=evalPage(page,root+'integral-'+stages[1],trace,{useInkPaths})
			const onStaff=n=>e.clefTruth.some(q=>q.staff===t.staff&&q.strict&&n.out.includes(q.gt))
			if(p.mass!==undefined){
				assert(onStaff(byId.get([...seen].at(-1))))
				continue
			}
			const h=byId.get(new Map(trace.heads).get(t.heads[0]))
			const stem=new Map(trace.stems).get(t.stems[0])
			assert(h&&h.cls==='noteheadFull'&&onStaff(h)&&h.out.includes(stem))
			assert(trace.flagLinks.some(([id,flag,level])=>id===t.stems[0]&&h.out.includes(flag)&&level===1&&byId.get(flag).cls.startsWith('flag8th')))
		}
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert(same(a,b),page)
	assert.equal(candidates(b,im).length,0)
}
console.log(counts)
for(const prefix of ['','system-bars-','flag-trial-']){
	const [a,b]=stages.map(k=>read('score-'+k+'/'+prefix+'local-audit'))
	for(const mode of ['local','parallel','uniform']){
		let gain=0
		for(const [i,t] of a.reports.entries()){
			const q=b.reports[i]
			assert(q.page===t.page&&q.staff===t.staff&&same(q.bars,t.bars))
			if(t[mode].hit)assert(q[mode].hit)
			else if(q[mode].hit)gain++
			if(q[mode].readings===1&&!q[mode].hit)assert(t[mode].readings===1&&!t[mode].hit)
		}
		assert.equal(a.reports.length,b.reports.length)
		console.log(prefix,mode,gain)
	}
}
