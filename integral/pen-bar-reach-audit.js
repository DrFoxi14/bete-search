'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-bar-reach')
const {project}=require('./score-time-support')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-bar-reach/',found=[],counts={},flagCounts={}
const flags=read('score-pen-flag-row-loop/eighth-audit').filter(t=>t.kind==='flag'&&t.events?.[0].onlyFlagChoice)
assert.equal(pages.length,15)
for(const page of pages){
	const a=read('integral-pen-flag-row-loop/'+page),b=read('integral-pen-bar-reach/'+page)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const bars=nodes.filter(n=>n.cls==='barline')
	const staves=nodes.filter(n=>n.cls==='staff').sort((x,y)=>x.top-y.top)
	for(const p of proofs){
		const g=a.res.graph
		const target=staves[b.relations.staves.findIndex(s=>s.id===p.staff)]
		const has=(n,x,y)=>maskAt(n,Math.round(x),Math.round(y))
		const contacts=p.contacts.slice(1).map(j=>g.nodes[j])
		assert(contacts.every(n=>n.y>=target.top&&n.y<target.top+target.h))
		const matches=bars.filter(n=>p.edges.every(id=>g.edges[id].points.some(([x,y])=>has(n,x,y))))
		assert.equal(matches.length,1)
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of g.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.bar===p.bar&&t.staff===p.staff))
		}
		apply(a,p)
		found.push([page,p.bar,p.staff,matches[0].id])
	}
	if(proofs.length&&a.brain){
		assert(!a.priorBrain)
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	const old=read('score-pen-flag-row-loop/'+page+'.fill')
	const m=read(dir+page+'.fill'),v=read(dir+page+'.voices')
	const domains=t=>t.vars.map(({excludedOnlyBySynchrony,...x})=>x)
	assert.deepEqual(domains(old),domains(m))
	assert.deepEqual(old.independent,m.independent)
	const projection=project(m,v)
	for(const e of projection.events){
		counts[e.status]=(counts[e.status]||0)+1
		assert.equal(e.duration,null)
		if(e.kind==='stem'&&flags.some(t=>t.page===page&&t.events[0].stem===e.ref))
			flagCounts[e.status]=(flagCounts[e.status]||0)+1
		for(const {pick,witness:w} of e.support){
			const c=v.timeline.chains[e.chain]
			const interval=c.solutions[w.vector].intervals[c.ids.indexOf(w.system)]
			assert(interval.support[v.systems[w.system].sides.indexOf(w.side)].includes(w.option))
			const side=v.sides[w.side]
			assert.equal(side.options[w.option].picks[side.ids.indexOf(e.id)],pick)
		}
	}
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
assert.equal(Object.values(flagCounts).reduce((a,b)=>a+b,0),flags.length)
console.log({found,counts,flagCounts})
