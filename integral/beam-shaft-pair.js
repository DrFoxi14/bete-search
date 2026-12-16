'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function shaftPairs(ctx,im){
	const {r,g,isolated,free,rows}=ctx,{byId,incident,valid,ink,strokes}=evidence(ctx,im)
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const occupied=new Set(r.symbols.flatMap(t=>t.masses||[]))
	for(const t of r.signals)for(const u of t.items||[])if(u.kind==='masă')occupied.add(u.id)
	const vertex=p=>p&&one(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))?.id
	const solid=(m,a,b,es=[])=>{
		const points=m.runs.flatMap(([y,l,h])=>Array.from({length:h-l+1},(_,i)=>[l+i,y]))
		return !occupied.has(m.id)&&continuous([...es,{a,b,points}],g.nodes,im)
	}
	const options=[]
	for(const group of r.beamGroups){
		if(group.length!==2||group[0]===group[1])continue
		const pair=group.map(i=>r.stems.find(s=>s.id===i))
		const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		if(!bars.length||bars.some(b=>b.stems.length!==2||!group.every(i=>b.stems.includes(i))))continue
		if(pair.some(s=>!s||s.staff!==pair[0].staff||!s.heads.length||s.beams.length!==bars.length||!bars.every(b=>s.beams.includes(b.id))))continue
		const shaft=one(pair[0].lineIds.filter(i=>pair[1].lineIds.includes(i)))
		if(shaft==null||rows.has(shaft))continue
		for(const s of pair){
			const keep=pair.find(t=>t!==s)
			const h=r.heads.find(t=>t.id===one(s.heads))
			if(r.signals.some(t=>t.beams?.some(i=>s.beams.includes(i))))continue
			if(!h||one(h.stems)!==s.id||r.links.accidentalHead.some(l=>l.headId===h.id))continue
			const m=one(g.masses.filter(t=>t.x===h.x&&t.y===h.y))
			const tip=vertex(s.headPoint),joint=vertex(s.freePoint),base=vertex(keep.freePoint)
			if(!m||!m.nodes.includes(tip)||joint==null||base==null)continue
			const segment=one(incident[tip].filter(e=>ends(e).includes(joint)&&e.lineIds.includes(shaft)))
			if(!segment)continue
			const pathToBase=singlePath(ctx.edges.get(shaft).map(e=>({ends:ends(e),e})),vertex(keep.headPoint),base)
			if(!pathToBase)continue
			const entry=pathToBase.route.map(a=>a.e)
			if(entry.includes(segment)||!valid(entry))continue
			for(const t of strokes.filter(t=>!t.class&&one(t.touches.heads)===h.id)){
				const peer=isolated.find(z=>z.id===one(t.touches.stems))
				if(!peer||peer.staff!==s.staff||!peer.heads.length||!peer.freePoint)continue
				const track=t.edges.map(i=>byId.get(i)),path=chain(track)
				const line=one(t.lineIds.filter(i=>free(i)&&ink(i).length===track.length&&ink(i).every(e=>track.includes(e))))
				if(!path||line==null||!valid(track))continue
				if(path.at(-1)===vertex(peer.freePoint))path.reverse()
				const port=path.at(-1)
				if(path[0]!==vertex(peer.freePoint)||!m.nodes.includes(port)||port===tip||!solid(m,tip,port))continue
				const arm=one(incident[path[0]].filter(e=>!track.includes(e)&&e.lineIds.some(i=>peer.lineIds.includes(i))))
				if(!arm)continue
				const all=[...entry,segment,...track,arm],lines=distinct(bars.flatMap(b=>b.lineIds)).filter(i=>i!==shaft)
				if(!lines.length||lines.some(i=>rows.has(i)||!ink(i).length))continue
				const extras=lines.flatMap(ink)
				let chord,hook,ledger
				if(base===joint){
					hook=one(lines)
					const vs=chain(extras)
					if(hook==null||!vs||!valid(extras))continue
					if(vs.at(-1)===base)vs.reverse()
					if(vs[0]!==base||incident[vs.at(-1)].length!==1)continue
				}else{
					const u=one(r.unexplained.filter(u=>u.kind==='masă'&&group.every(i=>u.touches.stems.includes(i))&&bars.every(b=>u.touches.beams.includes(b.id))))
					const mass=u&&g.masses[u.id]
					if(!mass||mass===m||!mass.nodes.includes(joint)||!mass.nodes.includes(base)||!solid(mass,joint,joint,[entry.at(-1)]))continue
					if(!lines.every(i=>ink(i).some(e=>ends(e).some(v=>mass.nodes.includes(v)))))continue
					const branch=one(extras.filter(e=>ends(e).some(v=>{
						const through=incident[v].filter(t=>entry.includes(t))
						return through.length===2&&g.nodes[v].through.some(pair=>through.every(t=>pair.includes(t.id)))&&
							incident[e.a+e.b-v].length===1
					})))
					if(branch)ledger=branch.id
					chord=mass.id
				}
				const proof=distinct([...all,...extras])
				const shaftNodes=distinct([...entry,segment].flatMap(ends))
				const released=hook==null?distinct(extras).filter(e=>!all.includes(e)).map(e=>({
					edge:e.id,touchesStem:ends(e).some(v=>shaftNodes.includes(v)),
					touchesMass:ends(e).some(v=>g.masses[chord].nodes.includes(v))
				})).sort((a,b)=>a.edge-b.edge):[]
				if(proof.some(e=>taken.has(e.id)||!valid([e])))continue
				if(r.unexplained.some(u=>u.edges?.some(i=>released.some(z=>z.edge===i))))continue
				if(r.signals.some(z=>z.near?.includes(s.id)||((z.stems?.includes(s.id)||z.heads?.includes(h.id))&&
					!['umplere-ambiguă','punte-deschisă','portativ-ambiguu'].includes(z.kind))))continue
				options.push({keep:keep.id,retire:s.id,peer:peer.id,head:h.id,mass:m.id,tip,port,chord,hook,ledger,
					stroke:t.id,line,shaft,released,edges:ids(proof),track:ids(track),prior:ids(bars)})
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.keep===c.keep||t.peer===c.peer||t.edges.some(i=>c.edges.includes(i))))).sort((a,b)=>a.keep-b.keep)
}
module.exports={shaftPairs}
