'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const single=(a,id)=>a.length===1&&a[0]===id
const same=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(i=>b.includes(i))
const at=(v,p)=>p&&v.x===p[0]&&v.y===p[1]
const center=(m,h)=>m.x===h.x&&m.y===h.y

function reach(es,start,stop){
	const reached=new Set(start)
	for(const i of reached){
		if(stop(i))continue
		for(const e of es)if(ends(e).includes(i))for(const j of ends(e))reached.add(j)
	}
	return reached
}

// Two halves meet at one vertex. A terminal spur back into that
// same carrier does not witness a connection between distinct stems.
function splitCarrier({r,g,edges,raw},b,im){
	if(b.stems.length!==2||!single(b.lineIds,b.lineId)||b.massIds?.length)return
	const ss=r.stems.filter(s=>b.stems.includes(s.id))
	if(ss.length!==2||ss[0].staff!==ss[1].staff)return
	if(!ss.every(s=>single(s.lineIds,b.lineId)&&single(s.beams,b.id)&&s.heads.length===1&&s.headPoint))return
	if(r.stems.some(s=>!ss.includes(s)&&s.lineIds.includes(b.lineId)))return
	if(r.beams.some(t=>t!==b&&t.lineIds.includes(b.lineId)))return
	const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
	if(groups.length!==1||!same(groups[0],b.stems))return
	const es=edges.get(b.lineId)
	const joint=[...new Set(es.flatMap(ends))].filter(i=>ss.every(s=>at(g.nodes[i],s.freePoint)))
	if(joint.length!==1)return
	const spur=es.filter(e=>single(e.lineIds,b.lineId)&&ends(e).includes(joint[0])&&ends(e).some(i=>{
		const v=g.nodes[i]
		return v.degree===1&&!v.masses.length&&(at(v,[b.x1,b.y1])||at(v,[b.x2,b.y2]))
	}))
	if(spur.length!==1||!supported(spur,g.nodes,im))return
	const line=raw.get(b.lineId)
	if(!line.points.length||!line.points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))return
	const reached=reach(es,joint,i=>g.nodes[i].masses.length)
	const parts=[]
	for(const s of ss){
		const h=r.heads.find(h=>h.id===s.heads[0])
		if(!h||!single(h.stems,s.id)||h.hollow!==false)return
		const ms=g.masses.filter(m=>center(m,h))
		if(ms.length!==1)return
		const sites=[...new Set(es.flatMap(ends))].filter(i=>g.nodes[i].masses.includes(ms[0].id))
		if(!sites.some(i=>reached.has(i)))return
		parts.push({stem:s.id,head:h.id,mass:ms[0].id,sites})
	}
	if(parts[0].mass===parts[1].mass)return
	return {beam:b.id,line:b.lineId,joint:joint[0],spur:spur[0].id,parts}
}
function repairs(ctx,im){
	const {r,g,edges,rows,free}=ctx,out=[]
	for(const b of r.beams){
		const split=splitCarrier(ctx,b,im)
		if(!split)continue
		const options=[]
		for(const part of split.parts){
			for(const [line,es] of edges){
				if(rows.has(line)||line===split.line)continue
				const terminals=es.flatMap(ends).filter(i=>g.nodes[i].degree===1&&g.nodes[i].masses.includes(part.mass))
				if(terminals.length!==1)continue
				const owners=r.beams.filter(t=>t.lineIds.includes(line))
				if(owners.length>1||(!owners.length&&!free(line)))continue
				const shared=r.stems.filter(s=>es.some(e=>e.lineIds.includes(s.lineId)))
				if(shared.length<2||!supported(es,g.nodes,im))continue
				const groups=r.beamGroups.filter(a=>a.some(i=>shared.some(s=>s.id===i)))
				if(groups.length!==1||!same(groups[0],shared.map(s=>s.id)))continue
				if(owners.length&&!same(owners[0].stems,groups[0]))continue
				const opposite=[]
				if(!owners.length){
					for(const i of new Set(es.flatMap(ends))){
						const v=g.nodes[i]
						if(v.degree!==1||v.masses.includes(part.mass))continue
						for(const s of r.stems){
							if(s.beams.length||s.beamCount||!s.heads.length||r.beamGroups.some(a=>a.includes(s.id)))continue
							const hit=edges.get(s.lineId).flatMap(ends).some(k=>at(g.nodes[k],s.freePoint)&&g.nodes[k].masses.some(m=>v.masses.includes(m)))
							if(hit)opposite.push(s.id)
						}
					}
					if(opposite.length!==1)continue
				}
				const keep=split.parts.find(t=>t!==part)
				const members=[...groups[0],...opposite,keep.stem]
				if(!members.every(id=>r.stems.find(s=>s.id===id).staff===shared[0].staff))continue
				options.push({...split,keep,drop:part,lineBeam:line,existing:owners[0]?.id,members,opposite})
			}
		}
		if(options.length===1)out.push(options[0])
		if(options.length)continue
		// An interior head has a continuing shaft through its ink mass.
		// Require a free terminal beyond it, distinct from the disputed spur.
		const inner=split.parts.filter(t=>t.sites.length>1)
		const tips=edges.get(split.line).filter(e=>e.id!==split.spur).flatMap(ends).filter(i=>g.nodes[i].degree===1&&!g.nodes[i].masses.length)
		if(inner.length!==1||tips.length!==1)continue
		const keep=split.parts.find(t=>t!==inner[0])
		const reached=reach(edges.get(split.line),tips,i=>i===split.joint||g.nodes[i].masses.length)
		if(!inner[0].sites.some(i=>reached.has(i))||keep.sites.some(i=>reached.has(i)))continue
		out.push({...split,keep,drop:inner[0],chord:true,tip:tips[0]})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.members?.some(i=>q.members?.includes(i))))
}
module.exports={repairs,splitCarrier}
