'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {sampled}=require('./anchor-cycle')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-head-forks')
let pairs=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		pairs++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of new Set([...p.body,p.shaft,...p.branches])){
			const e=g.edges.find(t=>t.id===id)
			cut(e.points[Math.floor(e.points.length/2)])
		}
		const points=[p.tip,p.root].map(i=>[g.nodes[i].x,g.nodes[i].y])
		const pixels=sampled({points}).points.map(([x,y])=>Math.round(x)+im.width*Math.round(y))
		const blank=[...new Set(pixels.filter(i=>!im.v[i]))]
		assert(blank.length)
		for(const i of blank)im.v[i]=1
		reject()
		for(const i of blank)im.v[i]=0
		assert.deepEqual(run(),base)
		for(const part of base.filter(t=>t.beam===p.beam)){
			r.symbols.push({edges:part.body})
			reject()
			r.symbols.pop()
			for(const field of ['beamStem','headStem']){
				const old=r.links[field]
				r.links[field]=old.filter(t=>t.stemId!==part.stem)
				reject()
				r.links[field]=old
			}
		}
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	assert.deepEqual(run(),base)
}
assert(pairs&&cuts)
console.log({pairs,cuts})
