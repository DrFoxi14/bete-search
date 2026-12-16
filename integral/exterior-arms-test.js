'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('exterior-arms')
let heads=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	assert.deepEqual(run(),base)
	for(const p of base){
		heads++
		const reject=()=>assert(!run().some(t=>t.root===p.root))
		const change=(x,y,expected)=>{
			const k=y*im.width+x,v=im.v[k]
			assert.equal(Boolean(v),expected)
			im.v[k]=v?0:1
			reject()
			im.v[k]=v
			cuts++
		}
		const carrier=r.signals.find(t=>t.proof?.shafts&&t.stems.includes(p.stem)).proof
		for(const id of new Set([...carrier.route,...carrier.shafts.flatMap(s=>s.edges),...p.body,...p.support,...p.path.filter(q=>q.edge!=null).map(q=>q.edge)])){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			change(x,y,true)
		}
		for(const q of p.path.filter(q=>q.mass!=null)){
			const [y,x]=g.masses[q.mass].runs[0]
			change(x,y,true)
		}
		if(p.face!=null){
			const [y,x]=g.faces[p.face].runs[0]
			change(x,y,false)
		}
		r.symbols.push({edges:p.body})
		reject()
		r.symbols.pop()
		const old=r.signals
		r.signals=old.filter(t=>!(t.proof?.shafts&&t.stems.includes(p.stem)))
		reject()
		r.signals=old
	}
	assert.deepEqual(run(),base)
}
assert(heads&&cuts)
console.log({heads,cuts})
