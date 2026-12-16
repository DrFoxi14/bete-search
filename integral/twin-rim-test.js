'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('twin-rim')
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
		for(const id of [...c.shaft,...c.rims.flat(),...c.crossing]){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		for(const id of c.faces){
			const f=g.faces[id],[y,x]=f.runs[0],k=y*im.width+x
			assert.equal(im.v[k],0)
			im.v[k]=255
			reject()
			im.v[k]=0
			const edges=f.boundary.edges
			f.boundary.edges=[]
			reject()
			f.boundary.edges=edges
			withdrawn++
		}
		const h=r.heads.find(q=>q.id===c.head)
		r.links.accidentalHead.push({head:h.id})
		reject()
		r.links.accidentalHead.pop()
		const s=r.stems.find(q=>q.id===c.stem),point=s.headPoint
		s.headPoint=s.freePoint
		reject()
		s.headPoint=point
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts&&withdrawn)
console.log({tested,cuts,withdrawn})
