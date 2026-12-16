'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {cycles,separate}=require('./beam-cycles')
// The pairing must survive changes of orientation and handwriting.
// A third independent route makes the choice non-unique.
for(const transform of [(x,y)=>[x,y],(x,y)=>[-y,x],(x,y)=>[-x,-y],(x,y)=>[x+3*y,y]]){
	const g={nodes:[0,1,2].map(i=>{
		const [x,y]=transform(i*10,0)
		return {x,y}
	})}
	const arc=(id,a,h)=>({id,a,b:a+1,points:[transform(a*10+4,h)]})
	const edges=[arc(1,0,-1),arc(2,0,6),arc(3,1,-7),arc(4,1,1)]
	assert.deepEqual(separate(g,edges,0,2,()=>true).lanes.map(es=>es.map(e=>e.id)),[[1,3],[2,4]])
	assert(!separate(g,[...edges,arc(5,1,2)],0,2,()=>true))
	assert(!separate(g,edges.slice(1),0,2,()=>true))
}
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-ledger-shift/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>cycles(index(input),im),base=run()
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
		for(const id of [...c.shaft,...c.loop,...c.bridges,...c.lanes.flat(),c.row]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			if(id===c.row)continue
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		r.links.accidentalHead.push({head:c.head})
		reject()
		r.links.accidentalHead.pop()
		r.beamGroups.push([c.retire])
		reject()
		r.beamGroups.pop()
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
