'use strict'
// Post-evaluation only. Nothing here is loaded by the page engine.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const dir='data/int-results/integral-pen-exterior-contour'
const main=new Set(['noteheadFull','noteheadHalf','noteheadWhole'])
assert.equal(pages.length,15)
const total={},reports=[]
for(const page of pages){
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={},ev=evalPage(page,dir,trace)
	const {relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const missing=ev.heads.fn.filter(f=>main.has(f.cls))
	assert.equal(missing.length,ev.heads.gtMain-ev.heads.tpMain)
	const counts={}
	for(const f of missing){
		const h=byId.get(f.id),refs=h.out.filter(i=>byId.get(i).cls==='stem')
		const stems=r.stems.filter(s=>refs.includes(S.get(s.id)))
		const anchors=stems.flatMap(s=>s.heads.filter(id=>byId.get(H.get(id))?.out.includes(S.get(s.id))))
		const status=!refs.length?'noReferenceStem':!stems.length?'noMatchedStem':anchors.length?'anchored':'unanchored'
		counts[status]=(counts[status]||0)+1
		total[status]=(total[status]||0)+1
		const attached=[...new Set(stems.flatMap(s=>s.heads))]
		const owners=attached.map(id=>({id,ref:H.get(id)??null}))
		const reverse=stems.filter(s=>s.freePoint&&maskAt(h,...s.freePoint.map(Math.round))).map(s=>({
			stem:s.id,flag:r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems?.includes(s.id))
		}))
		reports.push({page,id:h.id,cls:h.cls,refs,stems:stems.map(s=>s.id),anchors,status,owners,reverse})
	}
	console.log(page,missing.length,JSON.stringify(counts))
}
console.log(reports.length,total)
const unanchored=reports.filter(t=>t.status==='unanchored')
console.log({
	empty:unanchored.filter(t=>!t.owners.length).length,
	unmatched:unanchored.filter(t=>t.owners.length&&t.owners.every(o=>o.ref===null)).length,
	other:unanchored.filter(t=>t.owners.some(o=>o.ref!==null)).length
})
const opposite=unanchored.filter(t=>t.owners.length&&t.reverse.length)
console.log({opposite:opposite.length,ambiguousFlag:opposite.filter(t=>t.reverse.some(q=>q.flag)).length})
fs.writeFileSync(dir+'/chord-gaps.json',JSON.stringify(reports))
