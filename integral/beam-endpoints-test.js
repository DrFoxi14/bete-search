'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-endpoints')
let cuts=0,ports=0,groups=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		groups++
		const reject=()=>assert(!run().some(t=>t.beam===p.beam))
		for(const id of [...p.route,...p.ports.flatMap(t=>t.shaft)]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		for(const q of p.ports){
			const s=r.stems.find(t=>t.id===q.stem),end=s.freePoint
			s.freePoint=s.headPoint
			reject()
			s.freePoint=end
			r.links.beamStem.push({stemId:s.id,beamId:p.beam})
			reject()
			r.links.beamStem.pop()
			ports++
		}
		r.symbols.push({edges:p.exclusive})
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
