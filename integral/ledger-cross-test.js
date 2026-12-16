'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('ledger-cross')
let crosses=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		crosses++
		const reject=()=>assert(!run().some(t=>t.root===p.root))
		for(const id of [...p.edges,p.contact,p.arm]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
			pts.reverse()
		}
		assert.deepEqual(run(),base)
		const t=r.signals[p.signal]
		r.signals.push({...t})
		reject()
		r.signals.pop()
		const line=r.unexplained.find(u=>u.kind==='trăsătură'&&u.id===p.line)
		line.ledgerHeads.push(t.heads[0])
		reject()
		line.ledgerHeads.pop()
		const links=r.links.headStem
		r.links.headStem=links.filter(q=>q.headId!==p.head)
		reject()
		r.links.headStem=links
		assert.deepEqual(run(),base)
	}
}
assert(crosses)
console.log({crosses,cuts})
