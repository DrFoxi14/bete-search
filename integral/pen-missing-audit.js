'use strict'
// Evaluation only. Inspect the remaining reference groups without
// exposing their locations, memberships or masks to the detector.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const dir='data/int-results/integral-'+(process.argv.includes('--pen-chord-corner')?'pen-chord-corner':'pen-island')
const counts={},records=[]
assert.equal(pages.length,15)
for(const page of pages){
	const trace={},e=evalPage(page,dir,trace)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {res,relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
	const stems=new Map(trace.stems),heads=new Map(trace.heads)
	const missing=nodes.filter(n=>n.cls==='beam'&&!e.beams.foundIds.includes(n.id))
	assert.equal(missing.length,e.beams.gt-e.beams.found)
	for(const b of missing){
		const owners=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.includes(b.id))
		const ids=[...new Set(owners.flatMap(n=>n.out.filter(k=>byId.get(k).cls==='stem')))]
		const mapped=ids.map(k=>r.stems.filter(s=>stems.get(s.id)===k))
		const linked=mapped.map((ss,j)=>ss.filter(s=>s.heads.some(h=>owners.some(n=>n.id===heads.get(h)&&n.out.includes(ids[j])))))
		const full=linked.every(group=>group.length)
		const state=!ids.length?'no-reference-stem':mapped.some(group=>!group.length)?'missing-stem':
			!full?'missing-head-link':ids.length===1?'single-stem':
			linked.every(group=>group.some(s=>s.beams.length))?'all-already-beamed':
			linked.every(group=>group.every(s=>!s.beams.length))?'all-free':'mixed'
		const overlaps=[]
		for(const edge of res.graph.edges){
			const hits=edge.points.filter(([x,y])=>maskAt(b,Math.round(x),Math.round(y))).length
			if(hits&&hits*2>=edge.points.length)overlaps.push({edge:edge.id,hits,total:edge.points.length})
		}
		counts[state]=(counts[state]||0)+1
		records.push({page,beam:b.id,state,ids,mapped:mapped.map(ss=>ss.map(s=>s.id)),linked:linked.map(ss=>ss.map(s=>s.id)),overlaps})
	}
}
console.log(counts,{total:records.length,noEdge:records.filter(t=>!t.overlaps.length).length})
fs.writeFileSync(dir+'/missing.json',JSON.stringify({counts,records},null,'\t'))
