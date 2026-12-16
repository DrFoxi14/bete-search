'use strict'
const {evidence,chain}=require('./beam-lanes')
const {paths}=require('./beam-port-paths')
const {portSupport}=require('./ink-ports')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const same=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))&&b.every(i=>a.includes(i))
function hooks(ctx,im){
	const {g,r,free,isolated}=ctx
	const {valid,ink,strokes,incident}=evidence(ctx,im)
	const at=(s,v)=>g.nodes[v].x===s.freePoint?.[0]&&g.nodes[v].y===s.freePoint?.[1]
	const pairs=r.beams.filter(b=>b.stems.length===2&&r.beamGroups.some(a=>same(a,b.stems))&&
		b.stems.every(i=>r.stems.some(s=>s.id===i&&same(s.beams,[b.id])&&s.beamCount===2)))
	if(!pairs.length)return []
	const anchors=paths(ctx,im,pairs.map(b=>b.id))
	const out=[]
	let support
	for(const u of strokes){
		if(u.class||u.assignedStem!=null||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
		const lines=u.lineIds.filter(i=>free(i)&&same(ink(i).map(e=>e.id),u.edges))
		if(lines.length!==1)continue
		const [line]=lines,es=ink(line),path=chain(es)
		if(!path||!valid(es)||r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>u.edges.includes(i))))continue
		const masses=sorted(path.flatMap(v=>g.nodes[v].masses))
		if(masses.length!==1)continue
		const [mass]=masses,m=g.masses[mass]
		if(r.symbols.some(t=>t.mass===mass||t.masses?.includes(mass))||
			r.signals.some(t=>t.items?.some(q=>q.kind==='masă'&&q.id===mass)))continue
		if(m.nodes.includes(path[0]))path.reverse()
		const first=path.findIndex(v=>m.nodes.includes(v))
		if(first<=0||path.slice(first).some(v=>!m.nodes.includes(v)))continue
		const tips=sorted([...path,...m.nodes])
		const contacts=[]
		for(const s of r.stems){
			const ends=tips.filter(v=>at(s,v))
			for(const node of ends){
				const via=m.nodes.includes(node)
				contacts.push({stem:s.id,node,via,order:via?first:path.indexOf(node)})
			}
		}
		contacts.sort((a,b)=>a.order-b.order)
		if(contacts.length!==3||contacts[0].order!==0||!contacts[2].via||contacts[1].via||
			!contacts[1].order||!same(u.touches.stems,contacts.slice(0,2).map(t=>t.stem)))continue
		const stems=contacts.map(t=>t.stem)
		if(new Set(stems).size!==3)continue
		const sites=stems.map(i=>r.stems.find(s=>s.id===i))
		if(new Set(sites.map(s=>s.staff)).size!==1||sites.some(s=>!s.heads.length))continue
		const extra=sites.filter(s=>isolated.includes(s))
		if(extra.length!==1||extra[0]===sites[1])continue
		const pair=stems.filter(i=>i!==extra[0].id)
		const eligible=anchors.filter(p=>same(p.ports.map(t=>t.stem),pair))
		if(eligible.length!==1)continue
		const [inner]=eligible
		if(inner.route.some(i=>u.edges.includes(i)))continue
		const legs=[]
		for(const {stem,node} of contacts){
			const s=sites.find(t=>t.id===stem)
			const port=inner.ports.find(t=>t.stem===stem)
			const arms=incident[node].filter(e=>s.lineIds.some(i=>e.lineIds.includes(i))&&!es.includes(e)&&
				(!port||[e.a,e.b].includes(port.node))&&valid([e]))
			if(arms.length!==1)break
			legs.push(arms[0].id)
		}
		if(legs.length!==contacts.length||new Set(legs).size!==legs.length)continue
		support??=portSupport(g,im)
		if(!support(m))continue
		// Both levels enter the same core at the same shaft. Contact
		// through that core cannot disambiguate a hook from a full span.
		const shared=inner.ports.filter(t=>m.nodes.includes(t.node)&&contacts.some(c=>c.via&&c.stem===t.stem))
		const alternatives=shared.map(t=>({beam:inner.beam,release:t.stem,keep:pair.filter(i=>i!==t.stem)}))
		out.push({line,stroke:u.id,edges:sorted(u.edges),mass,contacts,stems,legs,inner,extra:extra[0].id,alternatives})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass===q.mass||q.stems.some(i=>p.stems.includes(i))))).sort((a,b)=>a.line-b.line)
}
function asHook(r,option){
	const b=r.beams.find(t=>t.id===option.beam)
	const s=r.stems.find(t=>t.id===option.release)
	if(!b||!s||!same(b.stems,[option.release,...option.keep])||!s.beams.includes(b.id)||
		!s.alternatives?.some(a=>a.beamCount===s.beams.length-1))throw Error('Unsupported hook')
	const link=r.links.beamStem.filter(t=>t.stemId===s.id&&t.beamId===b.id)
	if(link.length!==1)throw Error('Inconsistent contact')
	b.stems=[...option.keep]
	b.hypothesis=true
	s.beams=s.beams.filter(i=>i!==b.id)
	s.alternatives=s.alternatives.filter(t=>t.beamCount!==s.beams.length).concat({beamCount:s.beamCount,source:'contact comun'})
	s.beamCount=s.beams.length
	r.links.beamStem=r.links.beamStem.filter(t=>t!==link[0])
}
module.exports={hooks,asHook}
