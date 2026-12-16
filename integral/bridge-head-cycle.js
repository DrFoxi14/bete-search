'use strict'
const {evidence,chain}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const ids=es=>unique(es.map(e=>e.id)).sort((a,b)=>a-b)

// The common stroke terminates on a mass at one shaft and on a
// circuit at the other. Resolve both ends in a single hypothesis.
function hooks(ctx,im){
	const {g,r,rows,free,edges}=ctx,{incident,byId,ink}=evidence(ctx,im)
	const labels=e=>unique(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))
	const records=r.unexplained.filter(u=>u.kind==='trăsătură')
	const bare=r.stems.filter(s=>s.headPoint&&s.freePoint&&s.heads.length===1&&!s.beams.length&&!s.beamCount&&
		!r.links.beamStem.some(q=>q.stemId===s.id)&&!r.beamGroups.some(a=>a.includes(s.id))&&
		r.links.headStem.filter(q=>q.headId===s.heads[0]&&q.stemId===s.id).length===1)
	const paths=[]
	for(const s of bare){
		const es=unique(s.lineIds.flatMap(i=>edges.get(i)))
		const at=pt=>unique(es.flatMap(ends)).filter(i=>g.nodes[i].x===pt[0]&&g.nodes[i].y===pt[1])
		const h=at(s.headPoint),f=at(s.freePoint)
		if(h.length!==1||f.length!==1)continue
		const path=singlePath(es.map(e=>({ends:ends(e),e})),h[0],f[0])
		if(path)paths.push({s,h:h[0],f:f[0],vs:path.vertices,es:path.route.map(a=>a.e)})
	}
	const out=[]
	let support
	for(const u of records){
		if(u.class||u.touches.heads.length!==1||u.edges.length!==1||u.touches.beams.length)continue
		const [old]=u.touches.heads,base=byId.get(u.edges[0])
		const suspect=paths.find(q=>q.s.heads.includes(old))
		if(!suspect||r.links.accidentalHead.some(q=>q.headId===old))continue
		const ledgers=records.filter(q=>q.ledgerHeads?.includes(old))
		if(ledgers.some(q=>q.ledgerHeads.length!==1||q.touches.heads.some(i=>i!==old)||
			!q.edges.every(i=>ends(byId.get(i)).includes(suspect.h)&&byId.get(i).lineIds.some(l=>suspect.s.lineIds.includes(l)))))continue
		for(const main of base.lineIds.filter(i=>free(i)&&ink(i).includes(base))){
			const span=ink(main),vs=chain(span)
			if(!vs||span.length!==2)continue
			for(const v of [vs[0],vs.at(-1)]){
				const j=vs[1],root=vs[0]===v?vs.at(-1):vs[0]
				if(!ends(base).includes(v)||g.nodes[v].masses.length!==1)continue
				const mass=g.masses[g.nodes[v].masses[0]]
				const owners=paths.filter(q=>q.s.staff===suspect.s.staff&&mass.nodes.includes(q===suspect?q.h:q.f))
				const anchors=paths.filter(q=>q.s.staff===suspect.s.staff&&(q===suspect?q.h:q.f)===root)
				if(owners.length!==1||anchors.length!==1)continue
				const [a]=anchors,[b]=owners
				if(a===b||a!==suspect&&b!==suspect)continue
				const shafts=[...a.es,...b.es]
				if(new Set(shafts).size!==shafts.length||span.some(e=>shafts.includes(e)))continue
				const flags=r.signals.flatMap((t,i)=>t.kind==='steag-ambiguu'&&t.stems?.includes(a.s.id)?[i]:[])
				if(flags.length!==1)continue
				support??=portSupport(g,im)
				if(!support(mass))continue
				const port=a===suspect?a.vs[1]:a.vs.at(-2)
				for(const side of incident[j].filter(e=>!span.includes(e))){
					const k=other(side,j)
					for(const arm of incident[k].filter(e=>e!==side&&[root,port].includes(other(e,k)))){
						if(shafts.includes(arm)||span.includes(arm))continue
						const hooks=arm.lineIds.filter(i=>free(i)&&i!==main&&ink(i).includes(arm))
						if(hooks.length!==1)continue
						const [hook]=hooks,branch=ink(hook)
						if(!chain(branch))continue
						for(const head of incident[suspect.f].filter(e=>!shafts.includes(e))){
							const far=other(head,suspect.f)
							const lines=head.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===head)
							if(lines.length!==1||lines[0]===main||lines[0]===hook)continue
							const [line]=lines,peer=a===suspect?b:a
							const rowSites=[far,suspect.f].filter(i=>incident[i].some(e=>labels(e).length))
							if(rowSites.length!==1)continue
							const [site]=rowSites,rowsAt=incident[site].filter(e=>labels(e).some(l=>l.startsWith(suspect.s.staff+'/')))
							if(rowsAt.length!==2||!labels(rowsAt[0]).some(l=>labels(rowsAt[1]).includes(l)))continue
							const row=rowsAt.find(e=>peer.vs.includes(other(e,site))||incident[other(e,site)].some(q=>q!==e&&ends(q).includes(peer.h)))
							if(!row)continue
							const next=other(row,site),link=peer.vs.includes(next)?[]:incident[next].filter(e=>ends(e).includes(peer.h))
							if(!peer.vs.includes(next)&&link.length!==1)continue
							const proof=unique([...shafts,...span,...branch,side,head,...rowsAt,...link,...ledgers.flatMap(q=>q.edges.map(i=>byId.get(i)))])
							if(!proof.every(e=>continuous([sampled(e)],g.nodes,im)))continue
							const used=ids([...span,...branch,head])
							if(r.symbols.some(q=>q.edges?.some(i=>used.includes(i))||q.lineIds?.some(i=>[main,hook,line].includes(i))))continue
							const parts=records.filter(q=>q.edges.includes(head.id))
							if(parts.length!==1||parts[0].class||!parts[0].touches.stems.includes(suspect.s.id))continue
							const flag=r.signals[flags[0]]
							if(r.signals.some(q=>q!==flag&&q.items?.some(item=>records.some(rec=>rec.kind===item.kind&&
								rec.id===item.id&&rec.edges.some(i=>used.includes(i))))))continue
							const claimed=records.filter(q=>flag.items?.some(i=>i.kind===q.kind&&i.id===q.id))
							if(!claimed.some(q=>q.edges.includes(a===suspect?head.id:arm.id)))continue
							out.push({stem:a.s.id,peer:b.s.id,replace:suspect.s.id,old,root,mass:mass.id,slot:flags[0],
								primary:main,hook,line,head:head.id,arm:arm.id,bridge:ids(span),body:ids(branch),edges:ids(proof)})
						}
					}
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&([q.stem,q.peer].some(i=>i===p.stem||i===p.peer)||p.primary===q.primary||p.hook===q.hook))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
