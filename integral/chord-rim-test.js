'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('chord-rim')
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
		const reject=()=>assert(!run().some(t=>t.retired===c.retired))
		for(const id of [...c.rim,c.entry]){
			const pts=g.edges.find(t=>t.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		const face=g.faces.find(f=>f.id===c.face)
		for(const id of c.rim){
			const edge=g.edges.find(e=>e.id===id)
			const duplicate={...edge,id:1+Math.max(...g.edges.map(e=>e.id))}
			g.edges.push(duplicate)
			face.boundary.edges.push(duplicate.id)
			reject()
			face.boundary.edges.pop()
			g.edges.pop()
		}
		if(c.conflict!=null){
			r.signals.push({kind:'unresolved',stems:[c.retired]})
			reject()
			r.signals.pop()
		}
		const [y,x]=face.runs[0]
		const k=y*im.width+x
		assert(!im.v[k])
		im.v[k]=255
		reject()
		im.v[k]=0
		r.stems.push({...r.stems.find(s=>s.id===c.stem),id:-1})
		reject()
		r.stems.pop()
		r.heads.push({...r.heads.find(h=>h.id===c.head),id:-1})
		reject()
		r.heads.pop()
		const s=r.stems.find(t=>t.id===c.retired)
		s.heads.push(-1)
		reject()
		s.heads.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
