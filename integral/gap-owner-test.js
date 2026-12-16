'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('gap-owner')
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
	r.symbols.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.mass===c.mass))
		const m=g.masses[c.mass],through=m.through
		m.through=[]
		reject()
		m.through=through
		const lines=input.res.lines
		input.res.lines=lines.map(t=>c.route.lines.includes(t.id)?{...t,points:[]}:t)
		reject()
		input.res.lines=lines
		withdrawn++
		for(const id of [...c.shaft,...c.route.edges]){
			const e=g.edges.find(e=>e.id===id)
			const [x,y]=e.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		// A new ink path between the island and shaft defeats the negative witness.
		const [y,x]=g.masses[c.island].runs[0]
		const [u,v]=r.stems.find(t=>t.id===c.stem).headPoint.map(Math.round)
		const saved=im.v
		im.v=saved.slice()
		im.v.fill(255,y*im.width+Math.min(x,u),y*im.width+Math.max(x,u)+1)
		for(let j=Math.min(y,v);j<=Math.max(y,v);j++)im.v[j*im.width+u]=255
		reject()
		im.v=saved
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts>=tested&&withdrawn)
console.log({tested,cuts,withdrawn})
