'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-open-cell')
let cuts=0,ports=0,groups=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		groups++
		const reject=()=>assert(!run().some(t=>t.outer===p.outer))
		for(const id of [...p.upper.route,...p.upper.ports.flatMap(t=>t.shaft),...p.lower.edges,
			...p.contacts.flatMap(q=>q.leg?.edges|| (q.extension!=null?[q.extension]:[]))]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		for(const q of p.contacts){
			const s=r.stems.find(t=>t.id===q.stem),end=s.freePoint
			s.freePoint=s.headPoint
			reject()
			s.freePoint=end
			const link=r.links.beamStem.find(t=>t.stemId===s.id&&t.beamId===p.outer)
			link.beamId=null
			reject()
			link.beamId=p.outer
			ports++
		}
		const points=[p.tip,p.leaf].map(i=>[g.nodes[i].x,g.nodes[i].y])
		const indices=require('./anchor-cycle').sampled({points}).points.map(([x,y])=>Math.round(x)+im.width*Math.round(y))
		const original=indices.map(i=>im.v[i])
		for(const i of indices)im.v[i]=255
		reject()
		indices.forEach((v,i)=>im.v[v]=original[i])
		r.symbols.push({edges:p.upper.exclusive})
		reject()
		r.symbols.pop()
		r.symbols.push({edges:p.lower.edges})
		reject()
		r.symbols.pop()
		r.signals.push({kind:'grindă-ambiguă',stems:p.stems})
		reject()
		r.signals.pop()
		assert.deepEqual(run(),base)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.beams.reverse()
	r.stems.reverse()
	r.beamGroups.reverse()
	assert.deepEqual(run(),base)
}
assert(cuts&&groups)
console.log({cuts,ports,groups})
