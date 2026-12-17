'use strict'
// Corrupt only the proposed stroke membership. Keep the raw page graph,
// image and original mark identity intact, including omitted terminal edges.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {tails}=require('./score-paired-tails')
const {reports}=require('../data/int-results/page-accidentals-review.json')
const counts=[1,2].map(removed=>({removed,total:0,naturals:0,other:0,correct:0,wrong:0}))
for(const page of pages){
	const {records}=reports.find(t=>t.page===page)
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync('data/int-results/integral-chord-ink/'+page+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const {symbol,head} of r.links.accidentalHead){
		const {hits}=records.find(t=>t.symbol===symbol&&t.head===head)
		assert.equal(hits.length,1)
		const natural=byId.get(hits[0]).cls==='accidentalNatural'
		const sign=r.symbols.find(t=>t.id===symbol)
		const test=omit=>{
			const row=counts[omit.length-1]
			row.total++
			row[natural?'naturals':'other']++
			const edges=sign.edges.filter(i=>!omit.includes(i))
			const proof=tails(g,{edges,masses:sign.masses},r.frame,im)
			if(proof)row[natural?'correct':'wrong']++
		}
		for(const [i,e] of sign.edges.entries()){
			test([e])
			for(const other of sign.edges.slice(i+1))test([e,other])
		}
	}
}
console.log(counts)
for(const row of counts)assert.equal(row.wrong,0)
