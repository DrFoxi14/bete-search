'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('ledger-tips')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	r.signals.reverse()
	r.unexplained.reverse()
	g.edges.reverse()
	for(const t of r.signals.filter(t=>t.kind==='punct-ambiguu'))t.items.reverse()
	assert.deepEqual(run(),base)
	for(const t of base){
		const reject=()=>assert(!run().some(x=>x.head===t.head))
		if(t.split){
			const n=g.nodes[t.joint],old=n.pixels
			const edge=g.edges.find(e=>e.id===t.split.dot[0])
			n.pixels=[...old,...edge.points.map(p=>p.map(Math.round))]
			reject()
			n.pixels=old
		}
		const u=r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===t.ledger)
		u.ledgerHeads.push(-1)
		reject()
		u.ledgerHeads.pop()
		for(const id of t.edges){
			const e=g.edges.find(e=>e.id===id),lines=e.lineIds
			e.lineIds=[]
			reject()
			e.lineIds=lines
			const tip=e.a===t.joint?e.b:e.a
			const [x,y]=g.nodes[tip].pixels[0],k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested)
console.log({tested})
