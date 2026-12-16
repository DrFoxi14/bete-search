'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// A terminal branch may inherit the row label. Verify the independent
// continuation to the second shaft and close the circuit via the beam.
function hooks(ctx,im){
	const {r,g,rows,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const levels=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	const out=[]
	let support
	for(const u of strokes){
		if(u.class||u.edges.length!==2||u.touches.stems.length!==1||u.touches.heads.length||u.touches.beams.length)continue
		const s=r.stems.find(s=>s.id===u.touches.stems[0])
		if(!s||s.beams.length!==1||s.beamCount!==1||!s.heads.length)continue
		const b=r.beams.find(b=>b.id===s.beams[0]&&b.stems.length===2&&b.stems.includes(s.id))
		if(!b||!r.beamGroups.some(a=>a.length===2&&a.every(i=>b.stems.includes(i))))continue
		const t=r.stems.find(t=>t.id!==s.id&&b.stems.includes(t.id)&&t.staff===s.staff&&t.beams.length===1&&t.beams[0]===b.id)
		if(!t||!t.heads.length||![s,t].every(v=>r.links.beamStem.filter(q=>q.stemId===v.id&&q.beamId===b.id).length===1))continue
		const body=u.edges.map(i=>byId.get(i))
		const leaf=body.find(e=>ends(e).some(v=>incident[v].length===1&&!g.nodes[v].masses.length))
		if(!leaf)continue
		const tip=ends(leaf).find(v=>incident[v].length===1),fork=other(leaf,tip)
		const bridge=body.find(e=>e!==leaf)
		if(!bridge||!ends(bridge).includes(fork)||incident[fork].length!==3)continue
		const root=other(bridge,fork)
		if(incident[root].length!==4||g.nodes[root].masses.length||g.nodes[fork].masses.length)continue
		const lines=leaf.lineIds.filter(i=>free(i)&&ink(i).length===2&&body.every(e=>ink(i).includes(e)))
		if(lines.length!==1||r.symbols.some(q=>q.lineIds?.includes(lines[0])||q.edges?.some(i=>u.edges.includes(i))))continue
		const [level]=levels(leaf)
		if(!level?.startsWith(s.staff+'/')||!levels(bridge).includes(level))continue
		const back=incident[fork].find(e=>!body.includes(e))
		if(!levels(back).includes(level))continue
		const route=[back],seen=new Set([root,fork])
		let v=other(back,fork)
		while(!seen.has(v)&&incident[v].length===2&&!g.nodes[v].masses.length){
			seen.add(v)
			const e=incident[v].find(e=>!route.includes(e))
			if(!e||!levels(e).includes(level))break
			route.push(e)
			v=other(e,v)
		}
		if(seen.has(v)||incident[v].length!==4||g.nodes[v].masses.length)continue
		const near=incident[root].filter(e=>e!==bridge),far=incident[v].filter(e=>e!==route.at(-1))
		const arms=[]
		for(const [set,site,stem] of [[near,root,s],[far,v,t]]){
			const side=set.filter(e=>levels(e).includes(level)),shaft=set.filter(e=>!side.includes(e))
			if(side.length!==1||shaft.length!==2||!shaft.every(e=>on(e,stem)))break
			const exit=shaft.find(e=>at(other(e,site),stem.freePoint))
			if(!exit)break
			arms.push({exit,node:other(exit,site)})
		}
		if(arms.length!==2)continue
		const [a,z]=arms
		const beams=incident[a.node].filter(e=>e!==a.exit&&on(e,b)&&g.nodes[other(e,a.node)].masses.some(i=>g.nodes[z.node].masses.includes(i)))
		if(beams.length!==1)continue
		const [beam]=beams
		const shared=g.nodes[other(beam,a.node)].masses.filter(i=>g.nodes[z.node].masses.includes(i))
		if(shared.length!==1)continue
		const [mass]=shared
		support??=portSupport(g,im)
		if(!support(g.masses[mass]))continue
		const paths=[...body,...route,...near,...far,beam]
		if(new Set(paths).size!==paths.length||!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
		out.push({stem:s.id,peer:t.id,primary:b.id,mass,level,root,fork,tip,line:lines[0],records:[u.id],
			body:[bridge.id,leaf.id],edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
