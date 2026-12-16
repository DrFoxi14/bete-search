'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-chord-ports')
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
		for(const id of [...p.edges,p.row,...p.contacts.flatMap(t=>[t.leg,...t.incoming||[]])].filter(i=>i!=null)){
			const pts=g.edges.find(e=>e.id===id).points
			cut(pts[Math.floor(pts.length/2)])
		}
		for(const c of p.contacts){
			const s=r.stems.find(t=>t.id===c.stem),heads=s.heads
			s.heads=heads.slice(0,1)
			reject()
			s.heads=heads
			if(c.mass==null&&c.core==null)continue
			const m=g.masses[c.mass??c.core],nodes=m.nodes,[y,x]=m.runs[0]
			cut([x,y])
			m.nodes=nodes.filter(i=>i!==(c.entry??c.site))
			reject()
			m.nodes=nodes
		}
		for(const t of [{edges:p.edges},{lineIds:[p.line]}]){
			r.symbols.push(t)
			reject()
			r.symbols.pop()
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
