'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('chord-mass-chain')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const line of input.res.lines)line.points.reverse()
	r.stems.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.stem===c.stem))
		for(const id of [...c.shaft,...c.internal]){
			const pts=g.edges.find(t=>t.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of c.heads){
			r.heads.push({...r.heads.find(h=>h.id===id),id:-1})
			reject()
			r.heads.pop()
		}
		const nodes=g.masses[c.mass].nodes
		g.masses[c.mass].nodes=nodes.filter(i=>i!==c.exit)
		reject()
		g.masses[c.mass].nodes=nodes
		r.stems.push({...r.stems.find(s=>s.id===c.stem),id:-1})
		reject()
		r.stems.pop()
		for(const id of [...c.shaft,...c.internal]){
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
