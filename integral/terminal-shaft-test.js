'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('terminal-shaft')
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
		const reject=()=>assert(!run().some(t=>t.line===c.line))
		for(const id of [...c.shaft,...c.rim]){
			const e=g.edges.find(e=>e.id===id)
			const [x,y]=e.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		const face=g.faces[c.face],runs=face.runs
		face.runs=[]
		reject()
		face.runs=runs
		const [y,x]=runs[0],k=y*im.width+x
		assert.equal(im.v[k],0)
		im.v[k]=255
		reject()
		im.v[k]=0
		const shaft=g.edges.find(t=>t.id===c.shaft[0])
		g.edges.push({...shaft,id:Math.max(...g.edges.map(t=>t.id))+1})
		reject()
		g.edges.pop()
		for(const i of c.members){
			const s=r.stems.find(t=>t.id===i)
			s.beamCount++
			reject()
			s.beamCount--
			const point=s.headPoint
			s.headPoint=s.freePoint
			reject()
			s.headPoint=point
			withdrawn++
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts&&withdrawn)
console.log({tested,cuts,withdrawn})
