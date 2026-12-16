'use strict'
// Independent reference audit for intervals made solely of quarter
// notes and quarter rests. Never imported by the detector or solver.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {join}=require('./score-voices')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
function audit(page,stage,gt){
	const dir=root+'integral-'+stage
	const trace={},e=evalPage(page,dir,trace)
	const {relations:r,res}=read('integral-'+stage+'/'+page)
	const base='score-'+stage+'/'+page
	const model=read(base+'.fill'),v=read(base+'.voices')
	const {nodes,byId}=gt,heads=new Map(trace.heads),stems=new Map(trace.stems)
	const refs=new Map()
	for(const t of r.symbols.filter(t=>t.kind==='pauză-pătrime')){
		const points=t.edges.flatMap(i=>res.graph.edges[i].points)
		const hits=nodes.filter(n=>n.cls==='restQuarter'&&points.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length*2>points.length)
		if(hits.length===1)refs.set(t.id,hits[0].id)
	}
	const sides=v.sides.map(s=>{
		const staff=e.clefTruth.find(q=>q.staff===s.staff&&q.strict)?.gt
		if(staff==null)return
		const [lo,hi]=s.bars.map(i=>r.barlines.find(t=>t.id===i).U)
		const events=nodes.filter(n=>{
			const u=r.frame.d[0]*(n.left+n.w/2)+r.frame.d[1]*(n.top+n.h/2)
			return u>lo&&u<hi&&/^(notehead|rest)/.test(n.cls)&&n.out.includes(staff)
		})
		if(!events.length||events.some(n=>!['noteheadFull','restQuarter'].includes(n.cls)||
			n.out.some(i=>/^(beam|flag|augmentationDot|tuplet)/.test(byId.get(i).cls))||
			n.in.some(i=>/^(augmentationDot|tuplet)/.test(byId.get(i).cls))))return
		const expected=events.map(n=>n.id).sort((a,b)=>a-b)
		const options=s.options.filter(o=>{
			const found=[]
			for(const id of s.events){
				const t=model.vars[id],q=t.choices[o.picks[s.ids.indexOf(id)]]
				if(q.reading==='unassigned')continue
				if(q.ticks!==model.unit)return false
				if(t.kind==='rest'){
					if(q.reading==='note'||!refs.has(t.ref))return false
					found.push(refs.get(t.ref))
				}else{
					if(!t.heads.length)return false
					for(const h of t.heads){
						const n=byId.get(heads.get(h))
						if(!n||!n.out.includes(stems.get(t.ref)))return false
						found.push(n.id)
					}
				}
			}
			return found.sort((a,b)=>a-b).join()===expected.join()
		})
		return {...s,expected,options}
	})
	const records=[]
	for(const [kind,groups] of [['pair',v.pairs],['system',v.systems]])for(const t of groups){
		const parts=t.sides.map(i=>sides[i])
		if(parts.some(q=>!q))continue
		const key=[page,kind,parts[0].bars.join(),parts.map(t=>t.staff).join()].join('/')
		const mono=join(parts,true),poly=join(parts)
		records.push({key,kind,events:parts.map(s=>s.expected),mono:mono.map(t=>t.ticks),poly:poly.map(t=>t.ticks)})
	}
	return records
}
const stages=['pen-rest-ports','pen-rest-walk'],reports=stages.map(()=>[])
assert.equal(pages.length,15)
for(const page of pages){
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const [i,stage] of stages.entries())reports[i].push(...audit(page,stage,gt))
}
const [prior,current]=reports
assert.deepEqual(current.map(t=>t.key),prior.map(t=>t.key))
for(const [i,t] of prior.entries()){
	assert.deepEqual(t.events,current[i].events)
	for(const k of ['mono','poly'])assert(t[k].every(x=>current[i][k].includes(x)))
}
for(const kind of ['pair','system'])console.log(kind,reports.map(a=>{
	const rows=a.filter(t=>t.kind===kind)
	return {eligible:rows.length,mono:rows.filter(t=>t.mono.length).length,poly:rows.filter(t=>t.poly.length).length}
}))
fs.writeFileSync(root+'score-pen-rest-walk/quarter-audit.json',JSON.stringify({stages,reports},null,'\t'))
