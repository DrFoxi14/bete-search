'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const sorted=a=>[...a].sort((a,b)=>a-b)
const same=(a,b)=>a.length===b.length&&sorted(a).every((v,i)=>v===sorted(b)[i])
const inside=(f,h)=>f.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)
const at=(n,[x,y])=>n.x===x&&n.y===y||n.pixels.some(([a,b])=>a===x&&b===y)
function shafts(ctx,im){
	const {g,r,rows}=ctx,{byId,ink,incident,valid}=evidence(ctx,im),out=[]
	const lines=new Map()
	for(const s of r.stems)for(const i of s.lineIds){
		if(!lines.has(i))lines.set(i,[])
		lines.get(i).push(s)
	}
	for(const [line,ss] of lines){
		if(ss.length<2||rows.has(line))continue
		const ids=ss.map(s=>s.id)
		if(ss.some(s=>s.lineIds.length!==1||s.heads.length!==1||!s.headPoint||!s.freePoint||
			s.beams.length||s.beamCount||s.alternatives.length||s.staff!==ss[0].staff))continue
		if(r.beamGroups.some(a=>a.some(i=>ids.includes(i)))||r.links.beamStem.some(t=>ids.includes(t.stemId)))continue
		const es=ink(line),sites=[...new Set(es.flatMap(ends))]
		const site=p=>{
			const vs=sites.filter(v=>at(g.nodes[v],p))
			if(vs.length===1)return vs[0]
		}
		const arcs=ss.map(s=>({s,ends:[site(s.freePoint),site(s.headPoint)]}))
		if(arcs.some(a=>a.ends.includes(undefined)))continue
		const tips=sites.filter(v=>arcs.filter(a=>a.ends.includes(v)).length===1)
		if(tips.length!==2)continue
		const start=tips.find(v=>incident[v].length===1),end=tips.find(v=>v!==start)
		if(start==null||incident[end].length===1)continue
		const segments=singlePath(arcs,start,end)
		if(!segments||segments.route.length!==ss.length)continue
		const path=singlePath(es.map(e=>({ends:ends(e),e})),start,end)
		if(!path||!sameInOrder(path.vertices.filter(v=>segments.vertices.includes(v)),segments.vertices))continue
		const last=segments.route.at(-1),first=segments.route[0]
		if(last.ends[1]!==end||first.ends[0]!==start)continue
		const terminal=last.s.heads[0],members=segments.route.map(a=>a.s.id)
		const hs=r.heads.filter(h=>ss.some(s=>s.heads.includes(h.id)))
		const head=hs.find(h=>h.id===terminal)
		if(hs.some(h=>h.staff!==ss[0].staff)||!head?.hollow||!same(head.stems,[last.s.id])||hs.length<2)continue
		const links=r.links.headStem.filter(t=>ids.includes(t.stemId)||hs.some(h=>h.id===t.headId))
		if(links.length!==ss.length||ss.some(s=>!links.some(t=>t.stemId===s.id&&t.headId===s.heads[0])))continue
		// Every internal head is claimed in both directions at one joint.
		const internal=hs.filter(h=>h!==head)
		if(internal.some(h=>{
			const pair=arcs.filter(a=>a.s.heads.includes(h.id))
			return pair.length!==2||!same(h.stems,pair.map(a=>a.s.id))||pair[0].ends[1]!==pair[1].ends[1]
		}))continue
		const faces=g.faces.filter(f=>inside(f,head))
		if(faces.length!==1)continue
		const [face]=faces,core=cycle(face.boundary.edges.map(i=>byId.get(i)))
		if(face.runs.some(([y,a,b])=>im.v.subarray(y*im.width+a,y*im.width+b+1).some(Boolean)))continue
		if(!core||core.rim.length!==new Set(core.rim.flatMap(ends)).size||!same([...new Set(core.rim.flatMap(ends))].filter(v=>path.vertices.includes(v)),[end]))continue
		const shaft=path.route.map(t=>t.e)
		if(!valid(shaft)||!valid(core.rim)||!valid([...shaft,...core.rim]))continue
		out.push({line,members,terminal,internal:sorted(internal.map(h=>h.id)),face:face.id,
			vertices:path.vertices,shaft:shaft.map(e=>e.id),rim:sorted(core.rim.map(e=>e.id))})
	}
	return out.sort((a,b)=>a.line-b.line)
}
function sameInOrder(a,b){
	return a.length===b.length&&a.every((v,i)=>v===b[i])
}
module.exports={shafts}
