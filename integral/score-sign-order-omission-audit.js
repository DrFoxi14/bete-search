'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {observe,match,index}=require('./score-sign-order')
const {reports}=require('../data/int-results/page-accidentals-review.json')
const counts=[1,2,3,4].map(removed=>({removed,total:0,correct:0,wrong:0}))
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-paired-tails/'+page+'.json'))
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const at=index(g),pool=observe(input,im,at)
	const {records}=reports.find(t=>t.page===page)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const link of r.links.accidentalHead){
		const {hits}=records.find(t=>t.symbol===link.symbol&&t.head===link.head)
		assert.equal(hits.length,1)
		const cls=byId.get(hits[0]).cls
		const sign=r.symbols.find(t=>t.id===link.symbol)
		function test(omit){
			const row=counts[omit.length-1]
			row.total++
			const symbol={...sign,kind:'becar-sau-diez',edges:sign.edges.filter(i=>!omit.includes(i))}
			const relations={...r,symbols:[symbol],links:{accidentalHead:[link]}}
			const [q]=observe({...input,relations},im,at)
			const proof=q&&match(pool,q)
			if(proof)row[cls==={becar:'accidentalNatural',diez:'accidentalSharp'}[proof.kind]?'correct':'wrong']++
		}
		function visit(start,chosen){
			if(chosen.length)test(chosen)
			if(chosen.length===counts.length)return
			for(let i=start;i<sign.edges.length;i++)visit(i+1,chosen.concat(sign.edges[i]))
		}
		visit(0,[])
	}
}
console.log(counts)
for(const row of counts)assert.equal(row.wrong,0)
