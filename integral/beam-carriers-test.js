'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const span=process.argv.includes('--beam-shared-span')
const rung=process.argv.includes('--beam-rungs')
const terminal=process.argv.includes('--beam-terminal-mass')
const continuation=span||rung||terminal||process.argv.includes('--beam-continuation')
const detect=span?require('./beam-shared-span').spans:rung?require('./beam-rungs').rungs:terminal?require('./beam-terminal-mass').terminalMass:continuation?require('./beam-continuation').continuations:require('./beam-carriers').carriers
const stage=span?'beam-rungs':rung?'beam-terminal-mass':terminal?'beam-continuation':continuation?'beam-carriers':'beam-cycles'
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
		const reject=()=>assert(!run().some(t=>t.beam===c.beam))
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
		const first=r.stems.find(s=>s.id===c.stems[0])
		const prior=first.freePoint
		first.freePoint=null
		reject()
		first.freePoint=prior
		for(const t of c.masses||[]){
			const mass=g.masses[t.mass],nodes=mass.nodes
			mass.nodes=nodes.slice(1)
			reject()
			mass.nodes=nodes
			const [y,x]=mass.runs[0],k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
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
