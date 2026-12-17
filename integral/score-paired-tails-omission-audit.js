'use strict'
// Corrupt only the proposed stroke membership. Keep the raw page graph,
// image and original mark identity intact, including omitted terminal edges.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {observe,adjacency,rowsOf}=require('./score-paired-tails')
const {reports}=require('../data/int-results/page-accidentals-review.json')
const counts=[1,2,3,4].map(removed=>({removed,total:0,naturals:0,other:0,correct:0,wrong:0,restored:0,complete:0}))
for(const page of pages){
	const {records}=reports.find(t=>t.page===page)
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync('data/int-results/integral-chord-ink/'+page+'.json'))
	const out=adjacency(g)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const {symbol,head} of r.links.accidentalHead){
		const {hits}=records.find(t=>t.symbol===symbol&&t.head===head)
		assert.equal(hits.length,1)
		const natural=byId.get(hits[0]).cls==='accidentalNatural'
		const sign=r.symbols.find(t=>t.id===symbol)
		const rows=rowsOf(r,sign)
		const test=omit=>{
			const row=counts[omit.length-1]
			row.total++
			row[natural?'naturals':'other']++
			const edges=sign.edges.filter(i=>!omit.includes(i))
			const proof=observe(g,{edges,masses:sign.masses},r.frame,im,rows,out)
			if(proof?.restored){
				assert(proof.restored.every(i=>omit.includes(i)))
				row.restored++
				if(proof.restored.length===omit.length)row.complete++
			}
			if(proof)row[natural?'correct':'wrong']++
		}
		function omitFrom(start,chosen){
			if(chosen.length)test(chosen)
			if(chosen.length===counts.length)return
			for(let i=start;i<sign.edges.length;i++)omitFrom(i+1,chosen.concat(sign.edges[i]))
		}
		omitFrom(0,[])
	}
}
console.log(counts)
for(const row of counts)assert.equal(row.wrong,0)
