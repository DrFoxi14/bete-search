'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('opposed-rows')
let proposals=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {g,r}=index(input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const paths=[...p.edges,...p.links.flat(),...p.witnesses].map(id=>g.edges.find(e=>e.id===id))
		for(const e of paths){
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,old=im.v[k]
			assert(old)
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		r.signals.push({items:[{kind:'trăsătură',id:p.stroke}]})
		reject()
		r.signals.pop()
		r.signals.push({reservedLines:p.lines})
		reject()
		r.signals.pop()
		const swap=e=>{[e.a,e.b]=[e.b,e.a];e.points.reverse()}
		paths.forEach(swap)
		assert.deepEqual(run(),base)
		paths.forEach(swap)
		assert.deepEqual(run(),base)
	}
}
assert(proposals)
console.log({proposals,cuts})
