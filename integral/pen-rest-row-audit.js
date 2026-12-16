'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pixels}=require('./gap-mass')
const second=process.argv.includes('--pen-page-profile')
const {candidates,apply}=require(second?'./pen-page-profile':'./pen-rest-row')
const {project}=require('./score-time-support')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const before=second?'pen-rest-row':'pen-bar-reach',after=second?'pen-page-profile':'pen-rest-row'
const dir='score-'+after+'/',prior='score-'+before+'/',found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const a=read('integral-'+before+'/'+page),b=read('integral-'+after+'/'+page)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const old=read(prior+page+'.fill')
	const proofs=candidates(a,im,old)
	if(second&&proofs.length){
		const relations={...a.relations,symbols:a.relations.symbols.filter(t=>t.kind!=='pauză-doime')}
		assert.deepEqual(candidates({...a,relations},im,old),[])
		const vars=old.vars.map(t=>t.kind!=='rest'?t:{...t,retained:t.retained.filter(i=>t.choices[i].reading!=='rest')})
		assert.deepEqual(candidates(a,im,{...old,vars}),[])
	}
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const staves=nodes.filter(n=>n.cls==='staff').sort((x,y)=>x.top-y.top)
	const m=read(dir+page+'.fill'),v=read(dir+page+'.voices')
	const seen=new Set()
	for(const p of proofs){
		const g=a.res.graph,half=second||p.kind==='pauză-doime'
		const staff=staves[a.relations.staves.findIndex(s=>s.id===p.staff)]
		const points=half?pixels(g.masses[p.mass]):p.edges.flatMap(i=>g.edges[i].points)
		const hits=nodes.filter(n=>n.cls===(half?'restHalf':'restQuarter')&&n.out.includes(staff.id)&&
			points.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length*2>points.length)
		assert.equal(hits.length,1)
		assert(!seen.has(hits[0].id))
		seen.add(hits[0].id)
		const tests=half?[points]:[...p.edges,p.link].map(k=>g.edges[k].points)
		for(const path of tests){
			const copy=im.v.slice()
			for(const [x,y] of path)copy[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v:copy},old).some(q=>half?q.mass===p.mass:q.link===p.link))
		}
		if(second){
			assert(p.witnesses.length)
			for(const w of p.witnesses){
				assert.equal(BigInt(w.target)-BigInt(w.total),2n*BigInt(old.unit))
				for(const [staff,assignment,total] of [[p.staff,w.picks,w.total],[w.staff,w.reference,w.target]]){
					const picks=new Map(assignment)
					const sum=old.vars.reduce((n,t,i)=>t.staff===staff&&t.kind!=='beam'&&t.lo>p.lo&&t.hi<p.hi?n+BigInt(t.choices[picks.get(i)].ticks):n,0n)
					assert.equal(String(sum),total)
					for(const row of old.rows.filter(q=>q.kind==='incidence'&&q.terms.some(z=>picks.has(z.id))))
						assert.equal(row.terms.reduce((n,z)=>n+BigInt(z.values[picks.get(z.id)]),0n),BigInt(row.target))
				}
			}
		}
		apply(a,p)
		const symbol=a.relations.symbols.at(-1)
		const event=m.vars.find(t=>t.kind==='rest'&&t.ref===symbol.id)
		assert.equal(event.duration,null)
		assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
		assert.deepEqual(event.choices.map(o=>BigInt(o.ticks)),[BigInt(m.unit)*(half?2n:1n),0n])
		found.push([page,p.staff,hits[0].id,hits[0].cls])
	}
	if(proofs.length&&a.brain){
		assert(!a.priorBrain)
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.equal(old.vars.length+proofs.length,m.vars.length)
	const projection=project(m,v)
	for(const t of old.vars){
		const q=m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.deepEqual(t.choices,q.choices)
		assert.deepEqual(t.retained,q.retained)
	}
	for(const t of read(prior+page+'.time-support').events){
		const q=projection.events.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.equal(q.duration,null)
		for(const k of t.ticks)assert(q.ticks.includes(k))
	}
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
for(const name of ['single-audit','eighth-audit'])assert.deepEqual(read(dir+name),read(prior+name))
console.log({found})
