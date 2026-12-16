'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('row-theta')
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
		const reject=()=>assert(!run().some(t=>t.proof.arm===c.proof.arm))
		const {proof:p}=c
		const change=(x,y,old)=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert.equal(Boolean(saved),old)
			im.v[k]=old?0:1
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of [...p.rim,...p.support,p.arm]){
			const e=g.edges.find(t=>t.id===id)
			change(...e.points[Math.floor(e.points.length/2)],true)
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const face of [...p.faces,...(p.other||[])]){
			const [y,x]=g.faces[face].runs[0]
			change(x,y,false)
			r.heads.push({face,id:-1})
			reject()
			r.heads.pop()
		}
		if(p.mass!=null){
			const [y,x]=g.masses[p.mass].runs[0]
			change(x,y,true)
			r.symbols.push({masses:[p.mass]})
			reject()
			r.symbols.pop()
		}
		const arm=g.edges.find(t=>t.id===p.arm)
		g.edges.push({...arm,id:1+Math.max(...g.edges.map(t=>t.id))})
		reject()
		g.edges.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
