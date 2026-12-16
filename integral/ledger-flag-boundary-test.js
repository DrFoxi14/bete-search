'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('ledger-flag-boundary')
let cuts=0,proposals=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-'+prior+'/'+page+'.json','utf8'))
	const ctx=index(input),{g,r}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	if(!base.length)continue
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		for(const id of [...p.edges,...p.bar.edges,...p.bar.marks.flatMap(m=>m.branches)]){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,old=im.v[k]
			assert(old)
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		const ledger=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.ledger)
		ledger.ledgerHeads.push(-1)
		reject()
		ledger.ledgerHeads.pop()
		const f=g.faces[p.face],original=f.boundary.edges
		f.boundary.edges=original.filter(i=>i!==p.bridge)
		reject()
		f.boundary.edges=original
		for(const line of p.lines){
			r.symbols.push({lineIds:[line]})
			reject()
			r.symbols.pop()
		}
		r.links.headStem.push({headId:p.head,stemId:-1})
		reject()
		r.links.headStem.pop()
		const h=r.heads.find(q=>q.id===p.head)
		r.heads.push({...h,id:-1})
		reject()
		r.heads.pop()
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
	r.stems.reverse()
	assert.deepEqual(detect(index(input),im),base)
}
assert(cuts&&proposals)
console.log({cuts,proposals})
