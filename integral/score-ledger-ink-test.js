'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {primitives}=require('./pen-motifs')
const {project}=require('./score-ledger-ports')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const counts={ports:0,shaft:0,merged:0}
for(const page of pages){
	const input=read('integral-pen-row-contact/'+page)
	const trial=read('score-pen-row-contact/'+page+'.review').ledgerPorts
	const graph=primitives(input.res),overlay=project(input,trial)
	const original=decodeGray('data/muscima-pp/images/'+page+'.png')
	const im={...original,v:original.v.slice()}
	const stroke=id=>overlay.relations.unexplained.find(t=>t.id===id&&t.kind==='trăsătură')
	for(const q of [...trial.claims,...trial.merged]){
		const kind=q.arms?'ports':q.chain?'shaft':'merged'
		const edges=q.ids.flatMap(i=>stroke(i).edges).concat(q.chain||[])
		for(const id of new Set(edges)){
			const pts=input.res.graph.edges[id].points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x
			assert(im.v[k])
			im.v[k]=0
			const next=kind==='merged'?require('./pen-ledger-units').units(overlay,im,graph):
				require('./pen-ledger-'+kind).candidates(input,im,graph)
			assert(!next.some(t=>t.head===q.head&&q.ids.every(i=>t.ids.includes(i))))
			im.v[k]=original.v[k]
			counts[kind]++
		}
	}
	assert.deepEqual(im.v,original.v)
}
console.log(counts)
assert.deepEqual(counts,{ports:40,shaft:151,merged:83})
