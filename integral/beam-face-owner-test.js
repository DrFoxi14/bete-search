'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-face-owner')
let cuts=0,proposals=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.line===p.line))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		for(const id of [p.edge,p.bridge,...p.legs,...p.shaft]){
			const pts=g.edges.find(e=>e.id===id).points
			cut(pts[Math.floor(pts.length/2)])
		}
		for(const i of [p.mass,p.core]){
			const [y,x]=g.masses[i].runs[0]
			cut([x,y])
		}
		const boundary=g.faces[p.face].boundary,edges=boundary.edges
		for(const id of [p.edge,p.bridge,...p.legs]){
			boundary.edges=edges.filter(i=>i!==id)
			reject()
		}
		boundary.edges=edges
		for(const t of [{edges:[p.edge]},{lineIds:[p.line]},{heads:[p.bad]}]){
			r.symbols.push(t)
			reject()
			r.symbols.pop()
		}
		r.links.accidentalHead.push({head:p.bad})
		reject()
		r.links.accidentalHead.pop()
		assert.deepEqual(run(),base)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.stems.reverse()
	r.unexplained.reverse()
	assert.deepEqual(run(),base)
}
assert(cuts&&proposals)
console.log({cuts,proposals})
