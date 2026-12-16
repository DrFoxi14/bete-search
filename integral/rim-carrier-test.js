'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {name,prior,detect}=require('./beam-stages').select('rim-carrier')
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
		const reject=()=>assert(!run().some(t=>t.proof.stroke===c.proof.stroke))
		const {proof:p}=c
		if(name==='rim-relay'){
			const {rows}=index(input)
			const core=new Set(g.edges.filter(e=>p.shaft.includes(e.id)||p.rim.includes(e.id)).flatMap(e=>[e.a,e.b]))
			const anchors=g.edges.filter(e=>p.support.includes(e.id)&&!core.has(e.a)&&!core.has(e.b)&&e.lineIds.some(i=>rows.has(i)))
			assert(anchors.length)
			for(const edge of anchors){
				// A second route to the same staff row destroys uniqueness.
				g.edges.push({...edge,id:1+Math.max(...g.edges.map(e=>e.id))})
				reject()
				g.edges.pop()
				const original=edge.lineIds
				edge.lineIds=original.filter(i=>!rows.has(i))
				reject()
				edge.lineIds=original
				const staff=r.staves.find(s=>s.id===c.staff)
				const row=staff.rows.find(l=>l.lineIds.some(i=>original.includes(i)))
				const other=staff.rows.find(l=>l!==row)
				const saved=row.lineIds
				row.lineIds=other.lineIds
				other.lineIds=saved
				reject()
				other.lineIds=row.lineIds
				row.lineIds=saved
			}
		}
		const change=(x,y,old)=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert.equal(Boolean(saved),old)
			im.v[k]=old?0:1
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of [...p.rim,...p.support,...p.shaft]){
			const e=g.edges.find(t=>t.id===id)
			change(...e.points[Math.floor(e.points.length/2)],true)
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		const f=g.faces[p.faces[0]]
		const [y,x]=f.runs[0]
		change(x,y,false)
		r.heads.push({staff:c.staff,x:f.x,y:f.y,face:f.id})
		reject()
		r.heads.pop()
		if(c.replace){
			const [y,x]=g.masses[c.replace.mass].runs[0]
			change(x,y,true)
			r.symbols.push({masses:[c.replace.mass]})
			reject()
			r.symbols.pop()
			const h=r.heads.find(q=>q.id===c.replace.head)
			r.barlines.push({U:h.x*r.frame.d[0]+h.y*r.frame.d[1],staves:[h.staff],lineIds:[]})
			reject()
			r.barlines.pop()
		}
		const u=r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===p.stroke)
		r.unexplained.push({...u,id:1+Math.max(...r.unexplained.map(q=>q.id))})
		reject()
		r.unexplained.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
