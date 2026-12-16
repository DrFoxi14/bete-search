'use strict'
const {evidence}=require('./beam-lanes')
const {separate}=require('./beam-cycles')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
function carriers(ctx,im){
	const {g,r,rows,edges}=ctx,{valid,ink,incident}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(s=>s.lineIds))
	const out=[]
	for(const b of r.beams){
		if(b.stems.length<2||b.lineIds.length<2||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		if([...r.unexplained,...r.residual].some(t=>t.touches?.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==b.id))continue
		const heads=ss.map(s=>r.heads.find(h=>h.id===s.heads[0]))
		if(heads.some(h=>!h||h.staff!==heads[0].staff))continue
		const staff=heads[0].staff
		const conflicts=ss.filter(s=>s.staff!==staff).map(s=>s.id).sort((a,b)=>a-b)
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		if(ss.some((s,i)=>i&&U(ss[i-1].freePoint)===U(s.freePoint)))continue
		const rails=unique(b.lineIds.flatMap(i=>edges.get(i))).filter(e=>e.a!==e.b)
		const sites=unique(rails.flatMap(ends))
		const contacts=ss.map(s=>sites.filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1]))
		if(contacts.some(a=>a.length!==1))continue
		const vs=contacts.flat(),split=separate(g,rails,vs[0],vs.at(-1),valid)
		if(!split)continue
		const {lanes,gates}=split
		const bridges=[],lines=[],tails=[],tracks=[],connectors=[]
		for(const es of lanes){
			const vertices=[vs[0]],positions=[]
			for(const e of es)vertices.push(other(e,vertices.at(-1)))
			for(const [i,v] of vs.entries()){
				let site=v
				if(!vertices.includes(v)){
					const joins=incident[v].filter(e=>!lanes.flat().includes(e)&&vertices.includes(other(e,v))&&
						ss[i].lineIds.some(j=>ink(j).includes(e)))
					if(joins.length!==1||!valid(joins))break
					bridges.push(joins[0])
					site=other(joins[0],v)
				}
				const pos=vertices.indexOf(site)
				if(i&&positions.at(-1)>=pos)break
				positions.push(pos)
			}
			if(positions.length!==vs.length)break
			const options=b.lineIds.filter(i=>{
				if(used.has(i)||rows.has(i)||r.beams.some(t=>t!==b&&t.lineIds.includes(i)))return false
				const own=ink(i)
				// Every interval must have its own samples. A shared staff
				// edge alone cannot supply an otherwise absent beam.
				if(positions.slice(1).some((end,k)=>!es.slice(positions[k],end).some(e=>own.includes(e))))return false
				if(es.some(e=>e.lineIds.some(j=>rows.has(j))&&!own.includes(e)))return false
				return own.every(e=>es.includes(e)||!lanes.flat().includes(e)&&
					[vs[0],vs.at(-1)].some(v=>ends(e).includes(v)&&incident[other(e,v)].length===1))
			})
			if(options.length!==1)break
			// Stem ends may be joined to the beam by terminal edges
			// without any sample of the carrier. Preserve these separately.
			const own=ink(options[0])
			const first=es.findIndex(e=>own.includes(e)),last=es.findLastIndex(e=>own.includes(e))
			const track=es.slice(first,last+1)
			const connectorsHere=[...es.slice(0,first),...es.slice(last+1)]
			if(!valid(track)||connectorsHere.some(e=>!vs.some(v=>ends(e).includes(v))))break
			tracks.push(track.map(e=>e.id))
			connectors.push(connectorsHere.map(e=>e.id))
			lines.push(options[0])
			tails.push(...ink(options[0]).filter(e=>!es.includes(e)))
		}
		if(lines.length!==2||lines[0]===lines[1])continue
		const proof=[...lanes.flat(),...bridges,...tails]
		if(proof.some(e=>claimed.has(e.id))||!valid(proof))continue
		out.push({beam:b.id,staff,conflicts,stems:ss.map(s=>s.id),gates,lines,tracks,connectors,lanes:lanes.map(es=>es.map(e=>e.id)),
			bridges:bridges.map(e=>e.id),tails:tails.map(e=>e.id).sort((a,b)=>a-b),shared:b.lineIds.filter(i=>!lines.includes(i)).sort((a,b)=>a-b)})
	}
	const owned=c=>[...c.lanes.flat(),...c.bridges,...c.tails]
	return out.filter(c=>!out.some(t=>t!==c&&owned(t).some(i=>owned(c).includes(i))))
}
module.exports={carriers}
