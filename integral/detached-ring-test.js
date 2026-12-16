'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {name,prior,detect}=require('./beam-stages').select('detached-ring')
let tested=0,cuts=0,needsRaster=0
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
		if(name==='detached-fork'){
			const arms=g.edges.filter(e=>p.support.includes(e.id)&&(e.a===p.root||e.b===p.root))
			assert.equal(arms.length,2)
			const {supported}=require('./anchor-cycle')
			if(!supported(arms,g.nodes,im))needsRaster++
			for(const arm of arms){
				const end=g.nodes[arm.a===p.root?arm.b:arm.a]
				assert.equal(end.pixels.length,1)
				change(...end.pixels[0],true)
				const saved=arm.lineIds
				arm.lineIds=[]
				reject()
				arm.lineIds=saved
			}
			const twin=structuredClone(g.faces[p.faces[0]])
			twin.id=g.faces.length
			g.faces.push(twin)
			reject()
			g.faces.pop()
		}
		if(p.peer){
			for(const i of [p.peer.single,p.peer.mass]){
				const [y,x]=g.masses[i].runs[0]
				change(x,y,true)
				r.symbols.push({masses:[i]})
				reject()
				r.symbols.pop()
			}
			for(const i of p.peer.edges){
				const e=g.edges.find(t=>t.id===i)
				change(...e.points[Math.floor(e.points.length/2)],true)
			}
		}
		const f=g.faces[p.faces[0]]
		const [y,x]=f.runs[0]
		change(x,y,false)
		r.heads.push({staff:c.staff,x:f.x,y:f.y})
		reject()
		r.heads.pop()
		const v=g.nodes[p.root],U=q=>q.x*r.frame.d[0]+q.y*r.frame.d[1]
		r.barlines.push({U:(U(f)+U(v))/2,staves:[c.staff],lineIds:[]})
		reject()
		r.barlines.pop()
		const u=r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===p.stroke)
		r.unexplained.push({...u,id:1+Math.max(...r.unexplained.map(q=>q.id))})
		reject()
		r.unexplained.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
if(name==='detached-fork')assert(needsRaster>0)
console.log({tested,cuts,needsRaster})
