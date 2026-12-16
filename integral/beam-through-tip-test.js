'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-through-tip')
let cuts=0,proposals=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.stems.some(i=>p.stems.includes(i))))
		const cut=([x,y],check=reject)=>{
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			check()
			im.v[k]=value
			cuts++
		}
		const point=id=>{
			const pts=g.edges.find(e=>e.id===id).points
			return pts[Math.floor(pts.length/2)]
		}
		for(const q of p.paths){
			for(const id of [...q.edges,...q.contacts.flatMap(c=>c.extension==null?[]:[c.extension])])cut(point(id))
			for(const id of q.masses){
				const m=g.masses[id],[y,x]=m.runs[0]
				cut([x,y])
			}
			for(const t of [{edges:q.edges},{lineIds:[q.line]}]){
				r.symbols.push(t)
				reject()
				r.symbols.pop()
			}
		}
		if(p.split){
			const rejectSplit=()=>assert(!run().some(t=>t.split?.bar===p.split.bar))
			for(const id of [...p.split.edges,p.split.leg])cut(point(id),rejectSplit)
			r.symbols.push({lineIds:[p.split.line]})
			rejectSplit()
			r.symbols.pop()
		}
		for(const i of p.stems){
			const s=r.stems.find(q=>q.id===i),tip=s.freePoint
			s.freePoint=s.headPoint
			reject()
			s.freePoint=tip
		}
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
