'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('shared-faces')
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
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		const {proof:p}=c
		const change=(x,y,old)=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert.equal(Boolean(saved),old)
			im.v[k]=old?0:1
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of p.rims.flat()){
			const e=g.edges.find(t=>t.id===id)
			change(...e.points[Math.floor(e.points.length/2)],true)
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const id of p.faces){
			const [y,x]=g.faces[id].runs[0]
			change(x,y,false)
		}
		const [y,x]=g.masses[p.mass].runs[0]
		change(x,y,true)
		const line=input.res.lines.find(q=>q.id===p.line),points=line.points
		const s=r.stems.find(q=>q.id===c.stem)
		line.points=[s.headPoint,s.freePoint]
		reject()
		line.points=points
		const [first,last]=p.faces.map(i=>g.faces[i])
		first.boundary.edges.push(last.boundary.edges[0])
		reject()
		first.boundary.edges.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
