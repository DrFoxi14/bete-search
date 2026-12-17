'use strict'
// Retain just two independent page examples and remove all other linked
// accidentals. Verify every new claim, including ones outside the hidden set.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {reports}=require('../data/int-results/page-accidentals-review.json')
const {review}=require('./score-chord-ink')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {pixels}=require('./gap-mass')
const root='data/int-results/',dir=root+'integral-double-sharp'
const totals={pages:0,pairs:0,added:0,hidden:0,restored:0,other:0,wrong:0}
for(const page of pages){
	const {paperCircuits,chordInk}=JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json'))
	const direct=chordInk.claims.filter(q=>q.directPorts)
	totals.pages++
	const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {records}=reports.find(t=>t.page===page)
	const trace={}
	evalPage(page,dir,trace)
	const owners=new Map(trace.heads)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=nodes.filter(t=>t.cls.startsWith('accidental'))
	const seen=new Set()
	totals.added+=direct.length
	const refs=require('./score-grid-profile').cells(input,im).filter(t=>!t.via.length&&t.signs.length===1&&
		['diez','becar','bemol'].includes(t.signs[0].kind)&&r.links.accidentalHead.some(u=>u.symbol===t.signs[0].id))
	const cases=direct.slice()
	for(const tips of new Set(refs.map(t=>t.tips.length))){
		const sources=require('./score-direct-ports').sources(refs,{tips:{length:tips},edges:[],masses:[]})
		if(sources)cases.push({sources})
	}
	for(const q of cases){
		const examples=q.sources.map(i=>records.find(t=>t.symbol===i))
		assert(examples.every(t=>t.status==='typed'&&t.kind==='diez'&&t.head!==q.head))
		assert.equal(new Set(examples.flatMap(t=>t.hits)).size,2)
		const key=q.sources.slice().sort().join()
		if(seen.has(key))continue
		seen.add(key)
		totals.pairs++
		const links=r.links.accidentalHead
		const hidden=links.filter(t=>!q.sources.includes(t.symbol))
		totals.hidden+=hidden.length
		const relations={...r,symbols:r.symbols.filter(s=>!hidden.some(t=>t.symbol===s.id)),
			links:{...r.links,accidentalHead:links.filter(t=>q.sources.includes(t.symbol))}}
		const trial=review({...input,relations},paperCircuits,im)
		const claimed=new Set()
		for(const p of trial.claims){
			const pts=p.edges.flatMap(i=>g.edges[i].points).concat(p.masses.flatMap(i=>pixels(g.masses[i])))
			const hits=marks.filter(t=>pts.some(([x,y])=>maskAt(t,Math.round(x),Math.round(y))))
			const h=byId.get(owners.get(p.head)),[n]=hits
			if(hits.length!==1||!h?.out.includes(n.id)||!n.in.includes(h.id)||claimed.has(n.id)||
				n.cls!=={diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat'}[p.kind]){
				console.log(page,p,h?.id,hits.map(t=>[t.id,t.cls,t.in]))
				totals.wrong++
				continue
			}
			claimed.add(n.id)
			if(hidden.some(t=>t.head===p.head))totals.restored++
			else totals.other++
		}
	}
}
console.log(totals)
assert.equal(totals.wrong,0)
