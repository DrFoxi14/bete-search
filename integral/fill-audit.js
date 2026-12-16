'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const root='data/int-results/',dir=root+'integral-repeat-pairs'
const sorted=a=>[...a].sort((a,b)=>a-b)
const sum={pages:0,conditionalChords:0,heads:0,primaryChanged:0,staffConflicts:0,extraGroups:0,extraEvents:0}
const report=[]
for(const page of pages){
	const prior=require('../'+root+'integral-rhythm-repeat-pairs/'+page+'.json')
	const {groups,chords,...meta}=require('../'+root+'integral-rhythm-fill-chords/'+page+'.json')
	assert.deepEqual({...meta,groups:groups.slice(0,prior.groups.length)},prior)
	const added=groups.slice(prior.groups.length)
	assert(added.every(t=>t.junctions&&t.events.length&&!t.issues.length))
	sum.extraGroups+=added.length
	sum.extraEvents+=added.flatMap(t=>t.events).length
	sum.pages++
	const trace={}
	evalPage(page,dir,trace)
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r,res:{graph:g}}=require('../'+dir+'/'+page+'.json')
	const used=new Set(groups.flatMap(t=>t.events.flatMap(v=>v.heads)))
	for(const c of chords){
		assert.equal(c.status,'conditional')
		assert.equal(c.duration,null)
		assert.equal(c.fill,'gol')
		const stem=byId.get(S.get(c.proof.stem))
		assert(stem?.cls==='stem')
		const owners=stem.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
		assert.deepEqual(sorted(c.heads.map(i=>H.get(i))),sorted(owners.map(n=>n.id)))
		const details=[]
		for(const id of c.heads){
			assert(!used.has(id))
			used.add(id)
			const n=byId.get(H.get(id))
			assert.equal(n.cls,'noteheadHalf')
			assert.deepEqual(n.out.filter(i=>byId.get(i).cls==='stem'),[stem.id])
			assert(!n.out.some(i=>/^(beam|flag)/.test(byId.get(i).cls)))
			const raw=r.heads.find(h=>h.id===id)
			if(!raw.hollow)sum.primaryChanged++
			const faces=c.proof.parts.find(p=>p.head===id).faces
			const inside=faces.filter(i=>{
				const f=g.faces[i]
				return f.x>=n.left&&f.x<n.left+n.w&&f.y>=n.top&&f.y<n.top+n.h
			})
			assert.deepEqual(inside,faces)
			details.push({id,ref:n.id,prior:raw.hollow,faces,centersInBox:inside})
			sum.heads++
		}
		if(c.proof.staffConflict)sum.staffConflicts++
		report.push({page,stem:stem.id,details})
		sum.conditionalChords++
	}
}
assert(sum.conditionalChords&&sum.extraGroups)
fs.writeFileSync(root+'fill-audit.json',JSON.stringify({sum,report},null,2))
console.log(sum)
