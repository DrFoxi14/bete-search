'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('ledger-bridge')
let tested=0,cuts=0,withdrawn=0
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
	r.heads.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		const ids=[c.bridge,c.peer,...c.arms.flatMap(a=>[...a.records,...a.ledger])]
		const records=r.unexplained.filter(t=>t.kind==='trăsătură'&&ids.includes(t.id))
		for(const id of [c.rowEdge,c.source,...records.flatMap(t=>t.edges)]){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		for(const t of records){
			r.signals.push({kind:'revendicare',items:[{kind:t.kind,id:t.id}]})
			reject()
			r.signals.pop()
			withdrawn++
		}
		const h=r.heads.find(q=>q.id===c.head)
		h.stems.push(c.arms[0].start)
		reject()
		h.stems.pop()
		const joint=g.nodes[c.joint],prior=joint.through
		joint.through=[]
		reject()
		joint.through=prior
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts&&withdrawn)
console.log({tested,cuts,withdrawn})
