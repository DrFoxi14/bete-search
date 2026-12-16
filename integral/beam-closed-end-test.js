'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-closed-end')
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
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of c.edges){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		const [y,x]=g.masses[c.mass].runs[0]
		cut(x,y)
		const through=g.nodes[c.root].through
		g.nodes[c.root].through=[]
		reject()
		g.nodes[c.root].through=through
		const face=g.faces[c.face],rim=face.boundary.edges
		face.boundary.edges=[]
		reject()
		face.boundary.edges=rim
		for(const id of c.cross){
			const e=g.edges.find(t=>t.id===id)
			g.edges.push({...e,id:1+Math.max(...g.edges.map(t=>t.id))})
			reject()
			g.edges.pop()
		}
		r.symbols.push({masses:[c.mass]})
		reject()
		r.symbols.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
