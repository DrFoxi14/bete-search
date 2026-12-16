'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {singlePath}=require('./chord-path')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]

// Suspend a competing head only if its entire set of ports is occupied.
// The surviving head must own a separate mass at the other end of the shaft.
function conflicts(ctx,im){
	const {r,g,rows}=ctx,out=[]
	const signals=r.signals.filter(t=>t.kind==='ramură-la-grindă'&&t.proof.turn!=null&&t.heads.length===2)
	if(!signals.length)return out
	const {byId,incident,ink}=evidence(ctx,im),support=portSupport(g,im)
	for(const t of signals){
		const p=t.proof,m=g.masses[p.mass],s=r.stems.find(s=>s.id===p.stem)
		if(!s||s.heads.length!==2||!s.heads.every(i=>t.heads.includes(i))||m.holes||m.nodes.length!==5||!support(m))continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==2||!hs.every(h=>h.stems.length===1&&h.stems[0]===s.id&&
			r.links.headStem.filter(a=>a.headId===h.id&&a.stemId===s.id).length===1))continue
		const owners=r.heads.filter(h=>h.x===m.x&&h.y===m.y)
		if(owners.length!==1||!hs.includes(owners[0]))continue
		const [drop]=owners,keep=hs.find(h=>h!==drop)
		if(r.links.accidentalHead.some(q=>q.headId===drop.id)||r.signals.some(q=>q!==t&&q.heads?.includes(drop.id)))continue
		if(r.stems.some(q=>q!==s&&q.heads.includes(drop.id))||r.symbols.some(q=>q.masses?.includes(m.id)))continue
		const anchor=g.masses.filter(a=>a.x===keep.x&&a.y===keep.y)
		if(anchor.length!==1||anchor[0]===m)continue
		const starts=anchor[0].nodes.filter(v=>at(g.nodes[v],s.headPoint))
		if(starts.length!==1)continue
		const ports=m.nodes.flatMap(v=>incident[v])
		if(ports.length!==5||new Set(ports).size!==5||m.nodes.some(v=>incident[v].length!==1))continue
		const [entry,exit,turn,arm]=[p.entry,p.exit,p.turn,p.body[0]].map(i=>byId.get(i))
		if(![entry,exit,arm].every(e=>ports.includes(e))||!turn)continue
		const sides=ports.filter(e=>![entry,exit,arm].includes(e))
		if(sides.length!==2||!rows.has(p.row)||!sides.every(e=>ink(p.row).includes(e)))continue
		const shaft=[...new Set(s.lineIds.flatMap(ink))]
		if(!shaft.includes(entry)||!shaft.includes(exit)||!shaft.includes(turn))continue
		const corner=ends(exit).find(v=>ends(turn).includes(v)&&at(g.nodes[v],s.freePoint))
		if(corner==null||incident[corner].length!==2)continue
		const beam=r.beams.find(b=>b.id===p.primary&&b.stems.includes(s.id)&&b.stems.includes(p.peer))
		const hook=r.beams.find(b=>t.beams.includes(b.id)&&b.stems.length===1&&b.stems[0]===s.id)
		if(!beam||!hook||![beam,hook].every(b=>s.beams.includes(b.id)&&r.links.beamStem.some(q=>q.stemId===s.id&&q.beamId===b.id)))continue
		if(!beam.lineIds.some(i=>ink(i).includes(turn))||!hook.edges?.includes(arm.id)||incident[p.tip].length!==1)continue
		const port=ends(entry).find(v=>m.nodes.includes(v))
		const path=singlePath(shaft.map(e=>({ends:ends(e),e})),starts[0],port)
		if(!path||path.route.at(-1).e!==entry||path.vertices.slice(0,-1).some(v=>m.nodes.includes(v)))continue
		const route=path.route.map(q=>q.e)
		if(!continuous(route.map(sampled),g.nodes,im)||![...ports,turn].every(e=>continuous([sampled(e)],g.nodes,im)))continue
		out.push({signal:r.signals.indexOf(t),stem:s.id,drop:drop.id,keep:keep.id,anchor:anchor[0].id,mass:m.id,
			route:route.map(e=>e.id),edges:[...new Set([...route,...ports,turn].map(e=>e.id))].sort((a,b)=>a-b)})
	}
	return out
}
module.exports={conflicts}
