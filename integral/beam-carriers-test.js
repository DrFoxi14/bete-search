'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {carriers}=require('./beam-carriers')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-cycles/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>carriers(index(input),im),base=run()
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
	for(const b of r.beams){
		b.lineIds.reverse()
		b.stems.reverse()
	}
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.beam===c.beam))
		for(const id of [...c.tails,...c.bridges,...c.lanes.flat()]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const line of c.lines){
			const raw=input.res.lines.find(t=>t.id===line),pts=raw.points
			raw.points=[]
			reject()
			raw.points=pts
		}
		const first=r.stems.find(s=>s.id===c.stems[0])
		const prior=first.freePoint
		first.freePoint=null
		reject()
		first.freePoint=prior
		const extra=g.edges.find(e=>e.id===c.lanes[0].at(-1))
		g.edges.push({...extra,id:-1})
		reject()
		g.edges.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
