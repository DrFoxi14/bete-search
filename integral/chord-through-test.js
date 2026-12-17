'use strict'
const assert=require('node:assert/strict')
const {inside}=require('./chord-through')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
let tests=0
for(const page of pages){
	const {candidates}=require('../data/int-results/score-pen-row-contact/'+page+'.review.json').chordContinuations
	for(const q of candidates.filter(t=>t.via==='through')){
		const {relations:r,res:{graph:g}}=require('../data/int-results/integral-island-signs/'+page+'.json')
		const im=decodeGray('data/muscima-pp/images/'+page+'.png')
		const m=g.masses[q.mass],s=r.stems.find(t=>t.id===q.stem)
		const es=g.edges.filter(e=>m.nodes.includes(e.a)||m.nodes.includes(e.b))
		assert.deepEqual(inside(g,r,s,m,es,im),q)
		for(const through of [[],[...m.through,...m.through]])
			assert.equal(inside(g,r,s,{...m,through},es,im),undefined)
		const beam={id:r.beams.length,stems:[s.id],lineIds:[s.lineId]}
		assert.equal(inside(g,{...r,beams:[...r.beams,beam]},{...s,beams:[beam.id]},m,es,im),undefined)
		assert.equal(inside(g,r,s,m,es.filter(e=>e.id!==q.edges[0]),im),undefined)
		tests++
	}
}
assert(tests>0)
