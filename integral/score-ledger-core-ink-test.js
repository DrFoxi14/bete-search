'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {primitives}=require('./pen-motifs')
const read=k=>JSON.parse(fs.readFileSync('data/int-results/'+k+'.json'))
const cuts={attached:0,detached:0}
for(const page of pages){
	const {claims}=read('score-pen-row-contact/'+page+'.review').ledgerCore
	if(!claims.length)continue
	const base=read('integral-ledger-ports/'+page),graph=primitives(base.res)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const original=im.v.slice()
	for(const q of claims){
		const kind=q.root===undefined?'detached':'attached'
		const detector=require(kind==='attached'?'./pen-ledger-root':'./pen-ledger-core')
		// Isolate the same shaft while preserving every competing head.
		const input={...base,relations:{...base.relations,stems:base.relations.stems.filter(s=>s.id===q.stem)}}
		const run=()=>detector.candidates(input,im,graph).filter(t=>t.head===q.head)
		assert.equal(run().length,1)
		for(const id of q.component){
			const pts=base.res.graph.edges[id].points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x
			assert(im.v[k])
			im.v[k]=0
			assert.equal(run().length,0)
			im.v[k]=original[k]
			cuts[kind]++
		}
	}
	assert.deepEqual(im.v,original)
}
console.log(cuts)
assert.deepEqual(cuts,{attached:38,detached:86})
