'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const unique=xs=>[...new Set(xs)]
function crosses(ctx,im){
	const {g,r,rows,free}=ctx
	const {byId,ink,incident,valid,strokes}=evidence(ctx,im)
	const claimedIds=new Set(r.signals.flatMap(t=>t.items||[]).filter(a=>a.kind==='trăsătură').map(a=>a.id))
	const occupied=new Set(r.unexplained.filter(t=>t.kind==='trăsătură'&&claimedIds.has(t.id)).flatMap(t=>t.edges||[]))
	const available=new Set(strokes.filter(t=>!t.class||t.class==='candidat-tijă').flatMap(t=>t.edges).filter(i=>!occupied.has(i)))
	const leaf=i=>!g.nodes[i].masses.length&&incident[i].length===1
	const options=[]
	// The two strokes of the cross have different continuations.
	// Only the head branch returns to the outer staff row.
	function cross(edge,site){
		const center=other(edge,site),arms=incident[center]
		if(arms.length!==4||g.nodes[center].masses.length||!arms.every(e=>available.has(e.id)&&(e===edge||leaf(other(e,center))))||!valid(arms))return
		const routes=strokes.filter(t=>t.edges.includes(edge.id))
		if(routes.length!==1||routes[0].edges.length!==2)return
		const branch=routes[0].edges.map(i=>byId.get(i))
		if(!branch.every(e=>arms.includes(e)))return
		const rest=arms.filter(e=>!branch.includes(e))
		const ledgers=strokes.filter(t=>t.edges.length===rest.length&&rest.every(e=>t.edges.includes(e.id)))
		if(ledgers.length!==1||ledgers[0].class)return
		const lines=es=>es[0].lineIds.filter(l=>free(l)&&es.every(e=>ink(l).includes(e)))
		const heads=lines(branch),bars=lines(rest)
		if(heads.length!==1||bars.length!==1||heads[0]===bars[0])return
		const [head]=heads,[ledgerLine]=bars,{x,y}=g.nodes[center]
		if(r.heads.some(h=>h.lineId===head||h.x===x&&h.y===y))return
		return {head,center,position:[x,y],branch:ids(arms),ledger:ledgers[0].id,ledgerLine}
	}
	for(const flag of r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1&&t.items?.length)){
		const s=ctx.isolated.find(s=>s.id===flag.stems[0])
		if(!s||s.heads.length!==1||!s.freePoint)continue
		const {staff}=s,others=r.signals.filter(t=>t!==flag).flatMap(t=>t.items||[])
		if(flag.items.some(a=>others.some(b=>a.id===b.id&&a.kind===b.kind)))continue
		const masses=flag.items.filter(a=>a.kind==='masă')
		if(masses.length!==1)continue
		const m=g.masses.find(t=>t.id===masses[0].id)
		if(!m?.runs.length||!m.nodes.some(i=>g.nodes[i].x===s.freePoint[0]&&g.nodes[i].y===s.freePoint[1]))continue
		const runs=m.runs.map(([y,x,z])=>({a:m.nodes[0],b:m.nodes[0],points:[[x,y],[z,y]]}))
		const claimed=r.unexplained.filter(t=>t.kind==='trăsătură'&&flag.items.some(a=>a.kind===t.kind&&a.id===t.id))
		const pool=unique(claimed.flatMap(t=>t.edges.map(i=>byId.get(i))))
		const foreign=new Set(others.filter(a=>a.kind==='trăsătură').map(a=>a.id))
		if(r.unexplained.some(t=>t.kind==='trăsătură'&&foreign.has(t.id)&&t.edges?.some(i=>pool.includes(byId.get(i)))))continue
		const tie=pool.filter(e=>ends(e).every(i=>m.nodes.includes(i)))
		const contacts=m.nodes.filter(i=>g.nodes[i].x===s.freePoint[0]&&g.nodes[i].y===s.freePoint[1])
		if(contacts.length!==1||!tie.some(e=>ends(e).includes(contacts[0])))continue
		const lanes=e=>e.lineIds.map(i=>rows.get(i)).filter(k=>k?.startsWith(staff+'/'))
		const row=(i,k)=>incident[i].some(e=>lanes(e).includes(staff+'/'+k))
		const last=r.staves.find(t=>t.id===staff).rows.length-1
		for(const t of claimed){
			const shaft=t.edges.map(i=>byId.get(i)),path=chain(shaft)
			if(!path||!valid(shaft))continue
			if(leaf(path.at(-1)))path.reverse()
			const [start,x]=path,tip=path.at(-1)
			if(!leaf(start)||leaf(tip)||!path.slice(1).every(i=>!g.nodes[i].masses.length))continue
			const lines=shaft[0].lineIds.filter(l=>free(l)&&shaft.every(e=>ink(l).includes(e)))
			if(lines.length!==1)continue
			for(const k of [0,last]){
				const step=k===0?1:-1
				if(!path.slice(1).every((i,j)=>row(i,k+j*step)))continue
				const lane=e=>lanes(e).includes(staff+'/'+k)
				const candidates=[]
				for(const link of incident[x].filter(lane)){
					const site=other(link,x)
					if(!row(site,k)||!valid([link])||incident[site].filter(lane).length<2)continue
					for(const edge of incident[site].filter(e=>available.has(e.id))){
						const h=cross(edge,site)
						if(h)candidates.push({...h,link})
					}
				}
				if(candidates.length!==1)continue
				const [{link,...h}]=candidates
				const rails=unique(pool.flatMap(e=>e.lineIds.filter(free))).filter(l=>l!==lines[0]&&l!==h.head&&l!==h.ledgerLine)
				for(const line of rails){
					const es=ink(line).filter(e=>pool.includes(e)),route=chain(es)
					if(!route)continue
					if(route.at(-1)===tip)route.reverse()
					if(route.slice(1).some(i=>path.includes(i))||route[0]!==tip||!m.nodes.includes(route.at(-1))||!valid([...runs,...tie,...es,...shaft,...h.branch.map(i=>byId.get(i)),link]))continue
					// The other arm continues through the junction but
					// has no proved second owner beyond it.
					const extensions=rails.filter(l=>l!==line).map(l=>{
						const segment=ink(l).filter(e=>pool.includes(e)&&!es.includes(e))
						const vs=chain(segment)
						if(!vs||!es.some(e=>ink(l).includes(e))||!valid([...es,...segment]))return
						if(vs.at(-1)===tip)vs.reverse()
						if(vs[0]!==tip||vs.slice(1).some(i=>route.includes(i)||path.includes(i)))return
						return {line:l,edges:ids(segment),end:vs.at(-1)}
					}).filter(Boolean)
					if(extensions.length!==1)continue
					const [extension]=extensions
					const part={...h,start,tip,line:lines[0],shaft:ids(shaft)}
					options.push({staff,anchor:s.id,mass:m.id,parts:[part],tie:ids(tie),row:[link.id],inner:{line,path:route,edges:ids(es)},extension})
				}
			}
		}
	}
	const lines=c=>[c.inner.line,c.extension.line,...c.parts.flatMap(p=>[p.line,p.head,p.ledgerLine])]
	const owned=c=>[...c.tie,...c.parts.flatMap(p=>[...p.branch,...p.shaft]),...c.inner.edges,...c.extension.edges]
	return options.filter(c=>!options.some(t=>t!==c&&(t.anchor===c.anchor||lines(t).some(l=>lines(c).includes(l))||owned(t).some(i=>owned(c).includes(i)))))
}
module.exports={crosses}
