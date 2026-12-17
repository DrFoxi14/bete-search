'use strict'
// Hide one existing link and its sign at a time, keeping all ink intact.
// Evaluate only the claims at the hidden head or touching the hidden sign.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pixels}=require('./gap-mass')
const loop=process.argv.includes('--loop-arms'),chord=process.argv.includes('--chord-ink')
const {review}=chord?require('./score-chord-ink'):loop?require('./score-loop-arms'):require('./score-grid-profile')
const {reports}=require('../data/int-results/page-accidentals-review.json')
const totals={}
for(const page of pages){
	const root='data/int-results/'
	const stage=chord?'integral-double-sharp':loop?'integral-sign-lanes':'integral-sharp-grid'
	const input=JSON.parse(fs.readFileSync(root+stage+'/'+page+'.json'))
	const paper=(chord||loop)&&JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json')).paperCircuits
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {relations:r,res:{graph:g}}=input
	const {records}=reports.find(t=>t.page===page)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(t=>t.cls.startsWith('accidental'))
	if(!loop&&!chord)for(const q of review(input,im).claims){
		const ids=q.sources.map(i=>{
			const source=records.find(t=>t.symbol===i)
			assert(source.status==='typed'&&source.kind==='diez')
			assert(r.links.accidentalHead.some(t=>t.symbol===i&&t.head!==q.head))
			return source.hits[0]
		})
		assert.equal(new Set(ids).size,2)
	}
	for(const link of r.links.accidentalHead){
		const {hits,owner}=records.find(t=>t.head===link.head&&t.symbol===link.symbol)
		assert.equal(hits.length,1)
		const n=gt.byId.get(hits[0])
		assert(n.in.includes(owner))
		const c=totals[n.cls]??={hidden:0,correct:0,wrong:0,abstain:0}
		c.hidden++
		const relations={...r,symbols:r.symbols.filter(s=>s.id!==link.symbol),
			links:{...r.links,accidentalHead:r.links.accidentalHead.filter(t=>t!==link)}}
		const {claims}=loop||chord?review({...input,relations},paper,im):review({...input,relations},im)
		let count=0
		for(const q of claims){
			const pts=q.edges.flatMap(i=>g.edges[i].points).concat(q.masses.flatMap(i=>pixels(g.masses[i])))
			const matched=marks.filter(t=>pts.some(([x,y])=>maskAt(t,Math.round(x),Math.round(y))))
			if(q.head!==link.head&&!matched.includes(n))continue
			count++
			if(q.head===link.head&&matched.length===1&&matched[0]===n&&n.cls==={diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat'}[q.kind])c.correct++
			else c.wrong++
		}
		if(!count)c.abstain++
		assert(count<=1)
	}
}
console.log(totals)
for(const c of Object.values(totals)){
	assert.equal(c.hidden,c.correct+c.wrong+c.abstain)
	assert.equal(c.wrong,0)
}
