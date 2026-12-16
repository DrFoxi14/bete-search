'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('row-sprout')
let cuts=0,proposals=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ctx=index(input),run=()=>detect(ctx,im),base=run()
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.arm===p.arm))
		for(const id of p.edges){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		const row=ctx.rows.get(p.line)
		ctx.rows.delete(p.line)
		reject()
		ctx.rows.set(p.line,row)
		r.symbols.push({edges:[p.arm]})
		reject()
		r.symbols.pop()
		r.signals.push({kind:'punct-ambiguu',heads:[p.head]})
		reject()
		r.signals.pop()
		assert.deepEqual(run(),base)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.unexplained.reverse()
	assert.deepEqual(detect(index(input),im),base)
}
assert(cuts&&proposals)
console.log({cuts,proposals})
