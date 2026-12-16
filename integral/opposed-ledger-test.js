'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('opposed-ledger')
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
		const reject=()=>assert(!run().some(t=>t.stem===c.stem))
		for(const id of [...c.shaft,...c.root,c.boundary,...c.arms]){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		const m=g.masses[c.mass],through=m.through
		m.through=[]
		reject()
		m.through=through
		withdrawn++
		const [y,x]=m.runs[0],k=y*im.width+x,old=im.v[k]
		im.v[k]=0
		reject()
		im.v[k]=old
		r.signals.push({kind:'revendicare',items:[{kind:'masă',id:c.mass}]})
		reject()
		r.signals.pop()
		const s=r.stems.find(t=>t.id===c.stem),point=s.freePoint
		s.freePoint=s.headPoint
		reject()
		s.freePoint=point
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts&&withdrawn)
console.log({tested,cuts,withdrawn})
