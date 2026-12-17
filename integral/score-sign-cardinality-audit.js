'use strict'
// Evaluation only. Inspect multiplicity independently of the link score.
// Project mask pixels in the observed staff frame, without interpreting
// left/right as an instruction to discard or repair a reference edge.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {reports,totals}=require('../data/int-results/page-accidentals-review.json')
const root='data/int-results/'
const counts={marks:0,links:0,matchedMarks:0,matchedLinks:0},shared=[]
for(const page of pages){
	const {records,missing}=reports.find(t=>t.page===page)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r}=JSON.parse(fs.readFileSync(root+'integral-island-signs/'+page+'.json'))
	const [a,b]=r.frame.d
	function span(n){
		let lo=Infinity,hi=-Infinity
		for(let y=n.top;y<n.top+n.h;y++)for(let x=n.left;x<n.left+n.w;x++)if(maskAt(n,x,y)){
			lo=Math.min(lo,a*x+b*y)
			hi=Math.max(hi,a*x+b*y)
		}
		assert(lo<=hi)
		return {lo,hi}
	}
	for(const n of nodes.filter(t=>t.cls.startsWith('accidental'))){
		const heads=n.in.map(i=>byId.get(i)).filter(h=>h.cls.startsWith('notehead')&&h.out.includes(n.id))
		if(!heads.length)continue
		const seen=records.filter(t=>t.hits.includes(n.id))
		counts.marks++
		counts.links+=heads.length
		counts.matchedMarks+=Number(seen.length>0)
		counts.matchedLinks+=seen.length
		for(const h of heads)assert.equal(seen.some(t=>t.owner===h.id),!missing.includes(n.id+'/'+h.id))
		if(heads.length===1)continue
		const body=span(n)
		const owners=heads.map(h=>{
			const range=span(h)
			const order=range.hi<body.lo?'before':range.lo>body.hi?'after':'overlap'
			return {head:h.id,order,matched:seen.some(t=>t.owner===h.id)}
		})
		shared.push({page,mark:n.id,kind:n.cls,owners})
	}
}
assert.equal(counts.links,totals.reference)
assert.equal(counts.matchedLinks,totals.confirmed)
assert.equal(counts.marks+shared.reduce((n,t)=>n+t.owners.length-1,0),counts.links)
console.log(JSON.stringify({counts,shared}))
fs.writeFileSync(root+'sign-cardinality.json',JSON.stringify({counts,shared}))
