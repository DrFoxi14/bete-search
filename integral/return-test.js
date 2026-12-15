'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {rings,candidates}=require('./return-ring')
let accepted=0,rejected=0
for(const page of pages){
	const input=require('../data/int-results/integral-fork/'+page+'.json')
	const {g,r}=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>rings(index(input),im),base=run()
	accepted+=base.length
	rejected+=candidates(index(input),im).length-base.length
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.line===c.line))
		const prior=r.ownershipConflicts
		r.ownershipConflicts=[]
		reject()
		r.ownershipConflicts=prior
		for(const id of [c.chord,...c.loop,...c.route,...c.crossing]){
			const [x,y]=g.edges.find(e=>e.id===id).points[0]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		r.barlines.push({lineIds:[c.line]})
		reject()
		r.barlines.pop()
		assert.deepEqual(run(),base)
	}
}
assert(accepted&&rejected)
console.log('return OK',{accepted,rejected})
