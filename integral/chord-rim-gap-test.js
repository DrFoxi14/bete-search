'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('chord-rim-gap')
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
		for(const id of [...c.rim,c.leaf,c.tip,...c.shaft]){
			const pts=g.edges.find(t=>t.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		const face=g.faces.find(f=>f.id===c.face),edges=face.boundary.edges
		for(const id of [c.tip,c.leaf]){
			face.boundary.edges=edges.filter(i=>i!==id)
			reject()
		}
		face.boundary.edges=edges
		const shaft=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===c.items[0])
		r.unexplained.push({...shaft,id:-1})
		reject()
		r.unexplained.pop()
		const f=g.faces.find(t=>t.id===c.ring)
		const [y,x]=f.runs[0],k=y*im.width+x
		assert(!im.v[k])
		im.v[k]=255
		reject()
		im.v[k]=0
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
