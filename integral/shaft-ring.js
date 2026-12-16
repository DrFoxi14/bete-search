'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
function shaftRings(ctx,im){
	const {g,r,isolated,rows,free}=ctx
	const {byId,ink,incident,valid}=evidence(ctx,im)
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const options=[]
	for(const s of isolated){
		if(!s.heads.length||s.lineIds.length!==1||!s.headPoint||!s.freePoint)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==s.heads.length||hs.some(h=>!h.hollow||h.staff!==s.staff||h.stems.length!==1))continue
		const [line]=s.lineIds,es=ink(line)
		const end=es.flatMap(ends).find(i=>g.nodes[i].x===s.freePoint[0]&&g.nodes[i].y===s.freePoint[1])
		if(end==null)continue
		const start=es.flatMap(ends).find(i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1])
		if(start==null)continue
		const route=singlePath(es.map(e=>({ends:ends(e),e})),start,end)
		if(!route)continue
		const path=route.vertices,shaft=route.route.map(t=>t.e)
		if(!valid(shaft))continue
		const existing=new Set(hs.flatMap(h=>h.face==null?[]:g.faces[h.face].boundary.edges))
		const touches=new Set(shaft.map(e=>e.id))
		for(const f of g.faces){
			if(f.boundary.masses.length||!f.boundary.edges.some(i=>touches.has(i))||f.boundary.edges.some(i=>used.has(i)||existing.has(i)))continue
			if(!hs.every(h=>(V(h)-V(f))*(V(g.nodes[end])-V(f))<0))continue
			if(!f.runs.length||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean)))continue
			const loop=cycle(f.boundary.edges.map(i=>byId.get(i)))
			if(!loop||!valid(loop.rim))continue
			const common=loop.rim.filter(e=>shaft.includes(e)),other=loop.rim.filter(e=>!shaft.includes(e))
			const a=chain(common),b=chain(other)
			if(!a||!b||a[0]!==b[0]||a.at(-1)!==b.at(-1)||b.slice(1,-1).some(i=>path.includes(i)))continue
			if(a.includes(end)||!other.some(e=>e.lineIds.some(i=>free(i)&&ink(i).includes(e))))continue
			const ports=[a[0],a.at(-1)].sort((x,y)=>path.indexOf(x)-path.indexOf(y))
			const support=[]
			for(const v of a.slice(1,-1)){
				for(const e of incident[v].filter(e=>!loop.rim.includes(e))){
					const labels=e.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(e))
					const opposite=b.slice(1,-1).flatMap(i=>incident[i]).filter(t=>!loop.rim.includes(t)&&t!==e&&t.lineIds.some(j=>labels.some(i=>rows.get(i)===rows.get(j))&&ink(j).includes(t)))
					if(opposite.length===1&&valid([...loop.rim,e,...opposite]))support.push(e,...opposite)
				}
			}
			if(support.length!==2||support.some(e=>used.has(e.id)))continue
			if(r.heads.some(h=>h.face===f.id||f.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)))continue
			options.push({stem:s.id,heads:[...s.heads],staff:s.staff,proof:{face:f.id,ports,rim:ids(loop.rim),support:ids(support)}})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.stem===c.stem||t.proof.rim.some(i=>c.proof.rim.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={shaftRings}
