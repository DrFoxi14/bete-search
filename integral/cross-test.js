'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {proposals}=require('./cross-proposals')
const {path}=require('./cross-cycle')
const {supportedTrace}=require('./beam-chain')
assert(path([{a:2,b:1},{a:0,b:1}],0,2))
assert(!path([{a:2,b:1}],0,2))
const sample=[{a:0,b:1,points:[[0,0],[1,0],[2,0]]}]
const nodes=[{pixels:[[0,0]]},{pixels:[[2,1]]}]
const mask={v:[1,1,0,0,0,1],width:3,height:2}
assert(supportedTrace(sample,{nodes},mask))
mask.v[1]=0
assert(!supportedTrace(sample,{nodes},mask))
let checked=0
for(const page of pages){
	const input=require('../data/int-results/integral-term/'+page+'.json')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {res}=input
	const withEdges=edges=>({...input,res:{...res,graph:{...res.graph,edges}}})
	const expected=proposals(input,im)
	const flipped=res.graph.edges.map(e=>({...e,a:e.b,b:e.a,points:[...e.points].reverse()})).reverse()
	assert.deepEqual(proposals(withEdges(flipped),im),expected,page+' edge reversal')
	for(const p of expected){
		const conflicts=q=>p.beams.some(i=>q.beams.includes(i))
		for(const line of p.beams){
			const edges=res.graph.edges.filter(e=>!e.lineIds.includes(line))
			assert(!proposals(withEdges(edges),im).some(conflicts),page+' missing beam')
		}
		for(const [x,y] of p.tips?p.tips.map(t=>t.xy):p.lines?p.xy:[p.xy]){
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			assert(!proposals(input,im).some(conflicts),page+' missing head ink')
			im.v[k]=ink
		}
		checked++
	}
}
assert(checked>0)
console.log('cross OK',checked)
