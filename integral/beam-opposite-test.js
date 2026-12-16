'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-opposite')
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
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.stem===c.stem))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of [...c.edges,...c.track]){
			const pts=g.edges.find(e=>e.id===id).points
			cut(...pts[Math.floor(pts.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		if(c.source==='mass'){
			const m=g.masses[c.mass],through=m.through
			const [y,x]=m.runs[0]
			cut(x,y)
			m.through=[]
			reject()
			m.through=through
		}else{
			const gaps=g.gaps
			g.gaps=gaps.filter(t=>t.line!==c.line)
			reject()
			g.gaps=gaps
			const faces=g.faces
			g.faces=faces.filter(f=>!c.faces.includes(f.id))
			reject()
			g.faces=faces
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
