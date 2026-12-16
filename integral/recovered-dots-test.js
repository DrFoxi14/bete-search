'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('recovered-dots')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	r.heads.reverse()
	r.stems.reverse()
	r.signals.reverse()
	r.barlines.reverse()
	assert.deepEqual(run(),base)
	for(const t of base){
		const reject=()=>assert(!run().some(x=>x.head===t.head))
		if(t.contextStems){
			for(const id of t.contextStems){
				const s=r.stems.find(q=>q.id===id),old=s.headPoint
				s.headPoint=null
				reject()
				s.headPoint=old
			}
		}
		if(t.node!=null){
			const n=g.nodes[t.node],pixels=n.pixels
			n.pixels=[]
			reject()
			n.pixels=pixels
			const edges=t.edges.map(i=>g.edges.find(e=>e.id===i))
			const lines=edges.map(e=>e.lineIds)
			for(const e of edges)e.lineIds=[]
			reject()
			edges.forEach((e,i)=>e.lineIds=lines[i])
		}
		if(t.ports){
			for(const id of t.edges){
				const e=g.edges.find(e=>e.id===id),lines=e.lineIds
				e.lineIds=[]
				reject()
				e.lineIds=lines
			}
			const m=g.masses[t.masses[0]]
			const u=r.unexplained.find(q=>q.kind==='masă'&&q.id===m.id)
			u.touches.heads.push(-1)
			reject()
			u.touches.heads.pop()
		}
		if(t.ledgers){
			const m=g.masses[t.masses[0]]
			const [d,n]=r.frame.d
			const points=m.runs.flatMap(([y,a,b])=>[[a,y],[b,y]])
			const U=([x,y])=>d*x+n*y
			const first=points.sort((a,b)=>U(a)-U(b))[0]
			for(const id of t.ledgers){
				const line=r.unexplained.find(q=>q.class==='linie-suplimentară'&&q.id===id)
				const edge=g.edges.find(e=>e.id===line.edges[0])
				edge.points.push(first)
				reject()
				edge.points.pop()
				line.ledgerHeads.push(-1)
				reject()
				line.ledgerHeads.pop()
			}
		}
		for(const id of [...t.masses,...t.base||[]]){
			const m=g.masses[id]
			const [y,x]=m.runs[0],k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			r.symbols.push({masses:[m.id]})
			reject()
			r.symbols.pop()
		}
		r.signals.push({kind:'punct-ambiguu',heads:[t.head],items:[]})
		reject()
		r.signals.pop()
		r.barlines.push({U:t.left,staves:[t.staff]})
		reject()
		r.barlines.pop()
		if(t.ports){
			const u=r.unexplained.find(q=>q.kind==='masă'&&q.id===t.masses[0])
			r.unexplained.push({...u,id:g.masses.length})
		}
		g.masses.push({...g.masses[t.masses[0]],id:g.masses.length})
		reject()
		g.masses.pop()
		if(t.ports)r.unexplained.pop()
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested)
console.log({tested})
