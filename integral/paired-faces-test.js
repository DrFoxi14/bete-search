'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('paired-faces')
let tested=0,cuts=0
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
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		const {proof:p}=c
		const change=(x,y,old)=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert.equal(Boolean(saved),old)
			im.v[k]=old?0:1
			reject()
			im.v[k]=saved
			cuts++
		}
		const sign=r.signals.find(t=>t.symbol===c.symbol&&t.proof?.proof?.upper!=null)
		for(const id of [...p.sides,...p.rims.flat(),...p.shaft,...sign.proof.proof.edges]){
			const e=g.edges.find(t=>t.id===id)
			change(...e.points[Math.floor(e.points.length/2)],true)
		}
		for(const id of p.faces){
			const [y,x]=g.faces[id].runs[0]
			change(x,y,false)
		}
		const [y,x]=g.masses[p.mass].runs[0]
		change(x,y,true)
		r.links.accidentalHead.push({symbol:c.symbol,head:c.head})
		reject()
		r.links.accidentalHead.pop()
		r.unexplained.push({...r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.stroke),id:1+Math.max(...r.unexplained.map(t=>t.id))})
		reject()
		r.unexplained.pop()
		r.barlines.push({U:r.heads.find(h=>h.id===c.head).x*r.frame.d[0]+r.heads.find(h=>h.id===c.head).y*r.frame.d[1],staves:[c.staff]})
		reject()
		r.barlines.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
