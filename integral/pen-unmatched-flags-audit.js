'use strict'
// Evaluation only. Inspect the reference owners of matched stems whose
// predicted heads all lack a match. Never supply these labels to IDSR.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {source,dir}=require('./score-source')
const cases=[],counts={}
assert.equal(pages.length,15)
for(const page of pages){
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(trace.heads),S=new Map(trace.stems)
	for(const s of r.stems){
		if(!S.has(s.id)||!s.heads.length||s.heads.some(i=>H.has(i)))continue
		const owners=byId.get(S.get(s.id)).in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
		for(const n of owners){
			const marks=n.out.map(i=>byId.get(i).cls)
			const flags=marks.filter(t=>t.startsWith('flag'))
			const group=flags.length?'flag':marks.includes('beam')?'beam':'other'
			counts[group]=(counts[group]||0)+1
			if(!flags.length)continue
			const opposite=flags.every(t=>s.dir==='jos'?t.endsWith('Up'):s.dir==='sus'&&t.endsWith('Down'))
			const heads=s.heads.map(i=>r.heads.find(h=>h.id===i))
			cases.push({page,stem:s.id,owner:n.id,kind:n.cls,flags,opposite,
				hollow:heads.every(h=>h.hollow===true),matchedElsewhere:[...H.values()].includes(n.id),
				signals:r.signals.filter(t=>t.stems?.includes(s.id)).map(t=>t.kind)})
		}
	}
}
const summary={counts,opposite:cases.filter(t=>t.opposite).length,
	hollowOpposite:cases.filter(t=>t.opposite&&t.hollow).length,matchedElsewhere:cases.filter(t=>t.matchedElsewhere).length}
console.log(summary)
fs.writeFileSync(dir+'unmatched-flags.json',JSON.stringify({summary,cases}))
