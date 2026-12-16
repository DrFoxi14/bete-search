'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {forks}=require('./beam-fork')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-rest-turn/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>forks(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const line of input.res.lines)line.points.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.stroke===c.stroke))
		for(const id of [...c.fork,...c.shaft,...c.contacts.flatMap(t=>t.edges)]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			if(c.fork.includes(id)||c.shaft.includes(id)){
				r.symbols.push({edges:[id]})
				reject()
				r.symbols.pop()
			}
		}
		for(const t of c.contacts){
			const v=g.nodes.find(v=>v.through?.some(a=>t.edges.every(i=>a.includes(i))))
			const prior=v.through
			v.through=[]
			reject()
			v.through=prior
		}
		const beam=r.beams.find(b=>b.id===c.beam),prior=beam.lineIds
		beam.lineIds=[]
		reject()
		beam.lineIds=prior
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
