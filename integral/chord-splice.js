'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const only=a=>a.length===1?a[0]:undefined

// One carrier, interrupted by a head mass and split at another
// junction. Keep both beam contacts distinct from the joining edge.
function chordSplices(ctx,im){
	const {r,g,rows,edges}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const at=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))?.id
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const row=e=>e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))
	const arc=e=>({ends:ends(e),e})
	const path=(es,a,b)=>singlePath(es.map(arc),a,b)?.route.map(q=>q.e)
	const between=(a,b)=>only(incident[a].filter(e=>ends(e).includes(b)))
	const result=[]
	for(const anchor of r.stems){
		if(anchor.beams.length!==1||anchor.beamCount!==1||anchor.heads.length!==1||anchor.lineIds.length!==1)continue
		const line=anchor.lineId,parts=r.stems.filter(t=>t.lineIds.includes(line))
		if(parts.length!==3||parts.some(t=>t.staff!==anchor.staff||t.lineIds.length!==1))continue
		const peers=parts.filter(t=>t!==anchor)
		if(r.links.beamStem.some(t=>peers.some(s=>s.id===t.stemId)))continue
		if(peers.some(t=>t.beams.length||t.beamCount||r.beamGroups.some(a=>a.includes(t.id))))continue
		const mid=only(peers.filter(t=>t.heads.length===1)),end=only(peers.filter(t=>t.heads.length===2))
		if(!mid||!end||!end.heads.includes(mid.heads[0]))continue
		const heads=[...anchor.heads,...mid.heads,...end.heads.filter(i=>!mid.heads.includes(i))]
		if(unique(heads).length!==3)continue
		const hs=heads.map(i=>r.heads.find(h=>h.id===i))
		if(hs.some(h=>!h||h.hollow||h.staff!==anchor.staff||h.stems.some(i=>!parts.some(t=>t.id===i))))continue
		if(parts.some(s=>s.heads.some(i=>!hs.find(h=>h.id===i).stems.includes(s.id))))continue
		const [joint,first,second,entry,exit,last]=[anchor.freePoint,anchor.headPoint,mid.freePoint,mid.headPoint,end.headPoint,end.freePoint].map(at)
		if([joint,first,second,entry,exit,last].some(v=>v==null))continue
		const mass=only(g.nodes[entry].masses.filter(i=>g.nodes[exit].masses.includes(i)))
		if(mass==null||entry===exit)continue
		const m=g.masses[mass]
		if(!m.runs.some(([y,a,b])=>Math.round(hs[1].y)===y&&a<=Math.round(hs[1].x)&&Math.round(hs[1].x)<=b))continue
		const upper=path(edges.get(line).filter(e=>!row(e)),joint,first)
		const join=between(first,second),lower=between(second,entry),tail=between(exit,last)
		if(!upper||!join||!lower||!tail||!ink(line).includes(lower)||!ink(line).includes(tail))continue
		if(!join.lineIds.some(i=>ctx.free(i)&&ink(i).includes(join)&&ink(i).includes(upper.at(-1))))continue
		const shaft=[...upper,join,lower,tail]
		const bar=r.beams.find(b=>b.id===anchor.beams[0])
		if(!bar||bar.stems.length!==2||!bar.stems.includes(anchor.id))continue
		const peer=r.stems.find(t=>t.id===bar.stems.find(i=>i!==anchor.id))
		const far=at(peer?.freePoint)
		if(far==null)continue
		const arms=incident[joint].filter(e=>!shaft.includes(e))
		const leaves=arms.filter(e=>incident[other(e,joint)].length===1)
		const link=only(arms.filter(e=>!leaves.includes(e)))
		if(!link||leaves.length!==2||leaves.some(e=>g.nodes[other(e,joint)].masses.length))continue
		const short=only(bar.lineIds.filter(i=>leaves.every(e=>ink(i).includes(e))))
		if(short==null||!ink(short).includes(link))continue
		const primary=other(link,joint)
		const long=path(unique(bar.lineIds.flatMap(ink)).filter(e=>!row(e)&&!shaft.includes(e)&&!arms.includes(e)),primary,far)
		if(!long)continue
		const main=bar.lineIds.filter(i=>i!==short&&long.some(e=>ink(i).includes(e)))
		if(!main.length||long.some(e=>!main.some(i=>ink(i).includes(e))))continue
		const all=[...shaft,...arms,...long]
		if(all.some(e=>owned.has(e.id))||unique(all).length!==all.length)continue
		const runs=m.runs.map(([y,x,z])=>({a:entry,b:exit,points:[[x,y],[z,y]]}))
		if(!valid([...shaft,...runs])||!valid([...all,...runs]))continue
		result.push({stem:anchor.id,retired:[mid.id,end.id],heads,staff:anchor.staff,beam:bar.id,
			proof:{mass,line,short,main,joint,primary,far,last,link:link.id,shaft:shaft.map(e=>e.id),entry,exit,leaves:ids(leaves),long:ids(long)}})
	}
	return result.filter(c=>!result.some(t=>t!==c&&t.beam===c.beam)).sort((a,b)=>a.stem-b.stem)
}
module.exports={chordSplices}
