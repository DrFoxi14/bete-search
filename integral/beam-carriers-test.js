'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior:stage,detect,terminal,span,continuation,rowEnd}=require('./beam-stages').select()
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+stage+'/'+page+'.json')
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
	for(const b of r.beams){
		b.lineIds.reverse()
		b.stems.reverse()
	}
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>c.joint?t.line===c.line:t.beam===c.beam))
		const lanes=continuation?c.tracks:c.lanes
		for(const id of [...(c.rowProof||c.tails),...(c.internal||[]),...c.bridges,...lanes.flat()]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			if(c.rowProof?.includes(id))continue
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const line of c.lines.flat()){
			const raw=input.res.lines.find(t=>t.id===line),pts=raw.points
			raw.points=[]
			reject()
			raw.points=pts
		}
		const first=r.stems.find(s=>s.id===c.stems.find(id=>id!==c.other))
		const prior=first.freePoint
		first.freePoint=null
		reject()
		first.freePoint=prior
		for(const t of c.masses||[]){
			const mass=g.masses[t.mass],nodes=mass.nodes
			mass.nodes=t.tip===undefined?nodes.slice(1):nodes.filter(v=>v!==t.tip)
			reject()
			mass.nodes=nodes
			const [y,x]=mass.runs[0],k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		if(c.joint){
			const signal=r.signals.find(t=>t.kind==='punte-deschisă'&&t.near?.includes(c.other)&&t.stems.includes(first.id))
			const near=signal.near
			signal.near=[]
			reject()
			signal.near=near
			for(const v of c.gates.slice(1,-1)){
				const through=g.nodes[v].through
				g.nodes[v].through=[]
				reject()
				g.nodes[v].through=through
			}
			if(c.joint.contact==='mass'){
				const m=g.masses[c.joint.mass],nodes=m.nodes
				for(const v of [c.joint.site,c.joint.tip]){
					m.nodes=nodes.filter(i=>i!==v)
					reject()
					m.nodes=nodes
				}
				const [y,x]=m.runs[0],k=y*im.width+x,saved=im.v[k]
				assert(saved)
				im.v[k]=0
				reject()
				im.v[k]=saved
				cuts++
			}else{
				const disputed=r.stems.find(s=>s.id===c.other),before=disputed.headPoint
				disputed.headPoint=null
				reject()
				disputed.headPoint=before
			}
		}
		if(c.subset){
			const mass=g.masses[c.mass],nodes=mass.nodes
			for(const v of [c.tip,c.leaf]){
				mass.nodes=nodes.filter(i=>i!==v)
				reject()
				mass.nodes=nodes
			}
			const [y,x]=mass.runs[0],k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		if(rowEnd){
			for(const id of c.rowPath.slice(1,-1)){
				const index=g.edges.findIndex(e=>e.id===id),edge=g.edges[index]
				const at=Math.floor(edge.points.length/2),point=edge.points[at]
				const v=g.nodes.length
				g.nodes.push({id:v,x:point[0],y:point[1],pixels:[point],through:[],masses:[]})
				const left={...edge,b:v,points:edge.points.slice(0,at+1)}
				const right={...edge,id:-1,a:v,points:edge.points.slice(at)}
				const pairs=g.nodes[edge.b].through
				g.nodes[edge.b].through=pairs.map(p=>p.map(i=>i===id?-1:i))
				g.edges.splice(index,1,left,right)
				const split=run().find(t=>t.beam===c.beam)
				assert(split)
				assert.deepEqual(split.members,c.members)
				assert.deepEqual(split.contacts,c.contacts)
				assert.deepEqual(split.lines,c.lines)
				assert(split.rowPath.includes(-1))
				g.edges.splice(index,2,edge)
				g.nodes[edge.b].through=pairs
				g.nodes.pop()
			}
			const entry=g.nodes[c.entry],through=entry.through
			entry.through=[]
			reject()
			entry.through=through
			const tail=g.edges.find(e=>e.id===c.sharedRows[0].edge),lines=tail.lineIds
			tail.lineIds=lines.filter(i=>i!==c.row)
			reject()
			tail.lineIds=lines
			for(const id of c.conflicts){
				const signal=r.signals.find(t=>t.kind==='portativ-ambiguu'&&t.stems.includes(id))
				const before=signal.staves
				signal.staves=before.filter(i=>i!==c.staff)
				reject()
				signal.staves=before
			}
		}
		if(span){
			for(const v of c.common){
				const before=g.nodes[v].through
				g.nodes[v].through=[]
				reject()
				g.nodes[v].through=before
			}
			const mass=g.masses[c.mass],nodes=mass.nodes
			for(const tip of c.tips){
				mass.nodes=nodes.filter(i=>i!==tip)
				reject()
				mass.nodes=nodes
			}
			for(const id of c.members[2]){
				const s=r.stems.find(s=>s.id===id)
				s.beamCount--
				reject()
				s.beamCount++
			}
		}
		if(terminal){
			const mass=g.masses[c.mass]
			const [y,x]=mass.runs[0],k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
			r.symbols.push({masses:[c.mass]})
			reject()
			r.symbols.pop()
			for(const i of c.tips){
				const before=mass.nodes
				mass.nodes=before.filter(v=>v!==i)
				reject()
				mass.nodes=before
			}
			const rows=c.rowProof.map(id=>g.edges.find(e=>e.id===id))
			const labels=rows.map(e=>e.lineIds)
			for(const e of rows)e.lineIds=[]
			reject()
			rows.forEach((e,i)=>{e.lineIds=labels[i]})
		}
		if(c.partial){
			const edge=g.edges.find(e=>e.id===c.tracks[1][0])
			const leaf=[edge.a,edge.b].find(v=>g.nodes[v].degree===1)
			assert.notEqual(leaf,undefined)
			g.edges.push({id:-1,a:leaf,b:leaf,points:[],lineIds:[]})
			reject()
			g.edges.pop()
			const rows=c.rowProof.map(id=>g.edges.find(e=>e.id===id))
			const labels=rows.map(e=>e.lineIds)
			for(const e of rows)e.lineIds=[]
			reject()
			rows.forEach((e,i)=>{e.lineIds=labels[i]})
		}
		const extra=g.edges.find(e=>e.id===lanes[0].at(-1))
		g.edges.push({...extra,id:-1})
		reject()
		g.edges.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
