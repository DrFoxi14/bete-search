'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]

// A bridge reaches a shaft through a mass marked as a chord head.
// Keep the previous endpoint reading in conflict with the new pair.
function hooks(ctx,im){
	const {g,r,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const bare=r.stems.filter(s=>s.heads.length&&!s.beams.length&&!s.beamCount&&
		!r.links.beamStem.some(q=>q.stemId===s.id)&&!r.beamGroups.some(a=>a.includes(s.id))&&
		s.heads.every(i=>r.links.headStem.filter(q=>q.headId===i&&q.stemId===s.id).length===1))
	const lines=e=>e.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===e)
	const available=strokes.filter(u=>!u.class&&u.edges.length===1&&!u.touches.beams.length&&!u.touches.barlines.length)
	const out=[]
	let support
	for(const u of available){
		if(u.touches.stems.length!==1||u.touches.heads.length!==1)continue
		const z=bare.find(q=>q.id===u.touches.stems[0]),[head]=u.touches.heads
		const s=bare.find(q=>q.heads.includes(head))
		if(!s||!z||s===z||s.staff!==z.staff||s.heads.length<2)continue
		const bridge=byId.get(u.edges[0]),main=lines(bridge)
		if(main.length!==1)continue
		for(const v of ends(bridge)){
			const j=other(bridge,v)
			if(g.nodes[v].masses.length!==1||g.nodes[j].masses.length)continue
			const m=g.masses[g.nodes[v].masses[0]]
			const ports=m.nodes.filter(i=>i!==v&&incident[i].length===1&&on(incident[i][0],s))
			if(ports.length!==1)continue
			const [port]=ports,entry=incident[port].filter(e=>on(e,s)),exit=incident[j].filter(e=>on(e,z))
			if(entry.length!==1||exit.length!==1)continue
			const tail=incident[j].filter(e=>e!==bridge&&e!==exit[0])
			if(!at(g.nodes[j],z.freePoint)&&!at(g.nodes[j],z.headPoint)&&
				!(tail.length===1&&tail[0].lineIds.some(i=>z.lineIds.includes(i))&&at(g.nodes[other(tail[0],j)],z.headPoint)))continue
			support??=portSupport(g,im)
			if(!support(m))continue
			for(const a of available){
				if(a===u)continue
				const arm=byId.get(a.edges[0]),hook=lines(arm)
				if(hook.length!==1||hook[0]===main[0])continue
				const tip=ends(arm).find(i=>incident[i].length===1&&!g.nodes[i].masses.length)
				if(tip==null)continue
				const root=other(arm,tip),inMass=m.nodes.includes(root)
				const paths=[bridge,arm,...entry,...exit,...tail]
				if(inMass){
					if(root===v||root===port||!a.touches.heads.includes(head))continue
				}else{
					if(root!==other(exit[0],j)||!a.touches.stems.includes(z.id))continue
					const back=incident[root].filter(e=>e!==arm&&e!==exit[0]&&on(e,z))
					if(back.length!==1)continue
					paths.push(...back)
				}
				if(new Set(paths).size!==paths.length||!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
				if(r.symbols.some(q=>q.lineIds?.some(i=>main.includes(i)||hook.includes(i))||q.edges?.some(i=>i===bridge.id||i===arm.id)))continue
				const owners=inMass?[s.id,z.id]:[z.id,s.id]
				const slots=r.signals.flatMap((t,i)=>t.kind==='steag-ambiguu'&&t.stems?.some(id=>owners.includes(id))?[i]:[])
				if(!slots.length)continue
				out.push({stem:owners[0],peer:owners[1],root,tip,mass:m.id,massStem:s.id,head,slots,
					conflicts:at(g.nodes[j],z.freePoint)?[s.id]:[s.id,z.id],primary:main[0],hook:hook[0],
					primaryRecord:u.id,records:[a.id],bridge:bridge.id,arm:arm.id,edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&([q.stem,q.peer].some(i=>i===p.stem||i===p.peer)||p.primary===q.primary||p.hook===q.hook))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
