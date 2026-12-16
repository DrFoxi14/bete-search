'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {paths}=require('./beam-port-paths')
let proofs=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-flag-conflicts/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const {beamDomains,inkDomains}=require('../data/int-results/integral-rhythm-flag-conflicts/'+page+'.json')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ids=beamDomains.flatMap(d=>d.beams.filter(b=>d.solutions.some(q=>!q.required.includes(b.id))).map(b=>b.id))
	const run=()=>paths(index(input),im,ids),base=run()
	assert.deepEqual(base,inkDomains.flatMap(d=>d.paths).sort((a,b)=>a.beam-b.beam))
	for(const p of base){
		proofs++
		const reject=()=>assert(!run().some(t=>t.beam===p.beam))
		for(const id of new Set([...p.route,...p.ports.flatMap(t=>t.shaft)])){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		r.symbols.push({edges:p.exclusive})
		reject()
		r.symbols.pop()
		const old=r.links.beamStem
		for(const q of p.ports){
			r.links.beamStem=old.filter(t=>t.stemId!==q.stem||t.beamId!==p.beam)
			reject()
		}
		r.links.beamStem=old
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	r.beams.reverse()
	ids.reverse()
	assert.deepEqual(run(),base)
}
assert(proofs&&cuts)
console.log({proofs,cuts})
