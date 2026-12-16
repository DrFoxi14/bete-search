'use strict'
const {evidence,chain}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const same=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))&&b.every(i=>a.includes(i))
function hooks(ctx,im){
	const {g,r,raw,free}=ctx
	const {valid,ink,incident,strokes}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const out=[],groups=[]
	let support
	for(const members of r.beamGroups){
		const sites=r.stems.filter(s=>members.includes(s.id))
		if(sites.length!==members.length||sites.some(s=>!s.heads.length||!s.headPoint||!s.freePoint))continue
		if(new Set(sites.map(s=>s.staff)).size!==1)continue
		sites.sort((a,b)=>U(a.headPoint)-U(b.headPoint))
		if(sites.some((s,i)=>i&&U(s.headPoint)===U(sites[i-1].headPoint)))continue
		const active=sites.filter(s=>s.beamCount===s.beams.length+1)
		if(active.length<2||sites.some(s=>!active.includes(s)&&s.beamCount!==s.beams.length))continue
		if(sites.indexOf(active.at(-1))-sites.indexOf(active[0])+1!==active.length)continue
		const bars=r.beams.filter(b=>b.stems.some(i=>members.includes(i)))
		if(!bars.some(b=>active.every(s=>b.stems.includes(s.id))))continue
		if(sites.some(s=>!same(s.beams,bars.filter(b=>b.stems.includes(s.id)).map(b=>b.id))||
			!same(s.beams,r.links.beamStem.filter(t=>t.stemId===s.id).map(t=>t.beamId))))continue
		const tips=active.map(s=>g.nodes.find(n=>s.freePoint[0]===n.x&&s.freePoint[1]===n.y)?.id)
		if(tips.includes(undefined)||new Set(tips).size!==tips.length)continue
		groups.push({active,tips,bars})
	}
	if(!groups.length)return []
	for(const line of raw.keys()){
		if(!free(line))continue
		const es=ink(line),path=chain(es)
		if(!path||!valid(es))continue
		const edges=sorted(es.map(e=>e.id))
		const records=strokes.filter(u=>u.edges.some(i=>edges.includes(i)))
		if(!records.length||records.some(u=>u.assignedStem!=null||u.class||u.touches.heads.length||u.touches.barlines.length))continue
		if(!edges.every(i=>records.some(t=>t.edges.includes(i))))continue
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>edges.includes(i))))continue
		for(const {active,tips,bars} of groups){
			if(![path[0],path.at(-1)].some(v=>tips.includes(v)))continue
			const stems=active.map(s=>s.id)
			if(records.some(t=>t.touches.stems.some(i=>!stems.includes(i))||t.touches.beams.some(i=>!bars.some(b=>b.id===i))))continue
			if(bars.some(b=>b.edges?.some(i=>edges.includes(i))||b.lineIds.flatMap(ink).some(e=>es.includes(e))))continue
			const contacts=[]
			for(const [i,s] of active.entries()){
				const tip=tips[i],atEnd=i===0||i===active.length-1
				let node=tip,mass,extension
				if(!path.includes(tip)){
					if(atEnd){
						const ports=[path[0],path.at(-1)].flatMap(v=>g.nodes[v].masses.filter(j=>g.nodes[tip].masses.includes(j)).map(j=>[v,j]))
						if(ports.length!==1)break
						node=ports[0][0]
						mass=ports[0][1]
						if(r.symbols.some(t=>t.mass===mass||t.masses?.includes(mass))||
							r.signals.some(t=>t.items?.some(q=>q.kind==='masă'&&q.id===mass)))break
						support??=portSupport(g,im)
						if(!support(g.masses[mass]))break
					}else{
						if(incident[tip].length!==1||g.nodes[tip].masses.length)break
						const [e]=incident[tip]
						node=e.a+e.b-tip
						if(!path.includes(node)||!e.lineIds.some(j=>s.lineIds.includes(j))||!valid([e]))break
						extension=e.id
					}
				}
				const site=mass==null?node:tip
				const arms=incident[site].filter(e=>e.id!==extension&&!es.includes(e)&&e.lineIds.some(j=>s.lineIds.includes(j))&&valid([e]))
				if(!arms.length)break
				contacts.push({stem:s.id,node,tip,arms:sorted(arms.map(e=>e.id)),...(mass==null?{}:{mass}),...(extension==null?{}:{extension})})
			}
			if(contacts.length!==active.length)continue
			const order=contacts.map(c=>path.indexOf(c.node))
			if(order[0]>order.at(-1))order.reverse()
			if(order[0]!==0||order.at(-1)!==path.length-1||order.some((v,i)=>i&&v<=order[i-1]))continue
			out.push({line,stems,edges,contacts,records:sorted(records.map(t=>t.id)),masses:sorted(contacts.flatMap(t=>t.mass==null?[]:[t.mass]))})
		}
	}
	function nested(p){
		const bars=r.beams.filter(b=>p.stems.every(i=>b.stems.includes(i))&&b.lineIds.length===2&&b.lineIds.includes(b.lineId))
		if(bars.length!==1)return
		const [bar]=bars,line=bar.lineIds.find(i=>i!==bar.lineId)
		if(line==null||ctx.rows.has(line)||r.beams.some(b=>b!==bar&&b.lineIds.includes(line)))return
		const es=ink(line),main=ink(bar.lineId)
		if(!es.length||!main.length||!valid(es)||es.some(e=>main.includes(e)||p.edges.includes(e.id)))return
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>es.some(e=>e.id===i))))return
		// Parallel graph edges joining the same junctions are both
		// retained as evidence. Count their shared endpoints once.
		const arcs=new Map()
		for(const e of es)arcs.set(sorted([e.a,e.b]).join(),e)
		const path=chain([...arcs.values()])
		if(!path)return
		const hits=[]
		for(const [i,c] of p.contacts.entries()){
			if(c.extension==null||![path[0],path.at(-1)].includes(c.node))continue
			const far=path[0]===c.node?path.at(-1):path[0]
			for(const j of [i-1,i+1]){
				const v=p.contacts[j]
				if(!v||v.node!==v.tip||path.includes(v.node))continue
				const leg=incident[v.node].filter(e=>e.a+e.b-v.node===far&&v.arms.includes(e.id))
				if(leg.length!==1)continue
				if(!es.some(e=>(e.a===far||e.b===far)&&e.lineIds.some(k=>r.stems.find(s=>s.id===v.stem).lineIds.includes(k))))continue
				hits.push({bar:bar.id,line,stems:[c.stem,v.stem],edges:sorted(es.map(e=>e.id)),leg:leg[0].id})
			}
		}
		if(hits.length===1)return hits[0]
	}
	const result=[]
	for(const p of out){
		const peers=out.filter(q=>q!==p&&(p.line===q.line||p.stems.some(i=>q.stems.includes(i))))
		const virtual=r.beams.filter(b=>b.stems.some(i=>p.stems.includes(i))&&!b.lineIds.length&&!b.edges?.length&&!b.massIds?.length)
		if(!virtual.length&&!peers.length){
			const split=nested(p)
			result.push({stems:p.stems,paths:[p],...(split?{split}:{})})
			continue
		}
		if(virtual.length!==1||peers.length!==1||!same(virtual[0].stems,p.stems))continue
		const [q]=peers
		if(p.line>=q.line||!same(p.stems,q.stems)||p.masses.length!==1||!same(p.masses,q.masses))continue
		if(p.edges.some(i=>q.edges.includes(i))||p.records.some(i=>q.records.includes(i)))continue
		if(!p.contacts.some(c=>c.mass!=null&&q.contacts.some(t=>t.stem===c.stem&&t.mass===c.mass&&t.node!==c.node)))continue
		if(!p.contacts.some(c=>c.node===c.tip&&q.contacts.some(t=>t.node===c.node&&t.arms.some(i=>c.arms.includes(i)))))continue
		result.push({stems:p.stems,paths:[p,q],replace:virtual[0].id})
	}
	return result.sort((a,b)=>a.paths[0].line-b.paths[0].line)
}
module.exports={hooks}
