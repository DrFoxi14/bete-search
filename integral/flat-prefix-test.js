'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {fragments}=require('./flat-order')
const {prior,detect}=require('./beam-stages').select('flat-prefix')
const {branches}=require('./flat-prefix')
const nodes=[{masses:[]},{masses:[0]},{masses:[0]},{masses:[]}]
const arm={a:0,b:1}
assert.deepEqual(branches([arm,{a:2,b:3}],nodes),[])
assert.deepEqual(branches([arm,{a:1,b:2}],nodes),[-1])
assert.deepEqual(branches([arm,{a:1,b:2}],nodes.map(()=>({masses:[]}))),[])
let tested=0,cuts=0,conflicts=0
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
	r.symbols.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.staff===c.staff))
		const clefs=r.symbols.filter(t=>c.peers.includes(t.staff)&&t.kind.startsWith('cheie-'))
		const kinds=clefs.map(t=>t.kind)
		for(const t of clefs)t.kind=c.accidental==='diez'?'cheie-fa':c.kind
		reject()
		clefs.forEach((t,i)=>t.kind=kinds[i])
		const check=c.accidental==='diez'?require('./sharp-order')[c.members.length===1?'single':'repeated']:fragments
		assert.deepEqual(check([{...c,marks:c.members}],c.members.length),[])
		for(const m of c.members){
			if(m.ports&&m.stems.length===1){
				const clef=r.symbols.find(t=>t.id===c.clef),saved=clef.edges
				const ends=i=>{
					const e=g.edges.find(t=>t.id===i)
					return [e.a,e.b]
				}
				assert(m.direct.length)
				for(const i of m.direct){
					clef.edges=saved.filter(j=>!ends(j).some(v=>ends(i).includes(v)))
					reject()
					clef.edges=saved
				}
			}
			if(m.ports){
				const s=r.stems.find(s=>s.id===m.stems[0]),old=s.lineIds
				s.lineIds=[-1]
				reject()
				s.lineIds=old
				for(const i of m.masses){
					const [y,x]=g.masses[i].runs[0],k=y*im.width+x,v=im.v[k]
					assert(v)
					im.v[k]=0
					reject()
					im.v[k]=v
				}
			}
			if(m.faces){
				const old=g.faces
				g.faces=old.filter(f=>!m.faces.includes(f.id))
				reject()
				g.faces=old
			}
			const edge=g.edges.find(t=>t.id===m.edges[0])
			const pixels=m.faces||m.ports?m.tips.flatMap(i=>g.nodes[i].pixels):[edge.points[0].map(Math.round)]
			assert(pixels.length)
			for(const [x,y] of pixels){
				const k=y*im.width+x,old=im.v[k]
				assert(old)
				im.v[k]=0
				reject()
				im.v[k]=old
				cuts++
			}
			r.symbols.push({kind:'revendicare',staff:c.staff,edges:m.edges})
			reject()
			r.symbols.pop()
			conflicts++
			if(!m.stems.length)continue
			r.signals.push({kind:'legătură-externă',stems:[m.stems[0],-1]})
			reject()
			r.signals.pop()
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts&&conflicts)
console.log({tested,cuts,conflicts})
