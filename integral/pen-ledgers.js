'use strict'
const {evidence,chain}=require('./beam-lanes')
const {primitives}=require('./pen-motifs')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function crossings(ctx,im){
	const {g,r,rows,free}=ctx,{byId,incident,valid}=evidence(ctx,im)
	const {edges}=primitives(ctx.res)
	const out=[]
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||u.class||u.assignedStem!=null||u.edges.length!==2||
			u.touches.rows.length||u.touches.beams.length||u.touches.barlines.length||u.touches.heads.length||u.touches.masses.length)continue
		const c=only(u.stemContacts||[])
		if(c?.at!=='corp'||only(u.touches.stems)!==c.stem)continue
		const s=r.stems.find(s=>s.id===c.stem)
		if(!s?.headPoint||!s.heads.length)continue
		const es=u.edges.map(i=>byId.get(i)),walk=chain(es)
		if(!walk||!valid(es))continue
		const [a,v,b]=walk
		if([a,b].some(i=>incident[i].length!==1||g.nodes[i].masses.length))continue
		if(!g.nodes[v].through.some(pair=>pair.every(i=>u.edges.includes(i))))continue
		const line=only(es[0].lineIds.filter(i=>free(i)&&es[1].lineIds.includes(i)))
		if(line===undefined)continue
		const shaft=only(g.nodes[v].through.filter(pair=>pair.every(i=>!u.edges.includes(i)&&
			edges.get(i).some(id=>s.lineIds.includes(id)))))
		if(!shaft)continue
		// Traverse the shaft in both directions. Stop at the head port or
		// first staff crossing, whichever comes first on that branch.
		function follow(first){
			let node=v,edge=byId.get(first)
			const seen=new Set([v]),path=[]
			while(edge){
				const w=other(edge,node)
				if(seen.has(w)||!valid([edge]))return
				seen.add(w)
				path.push(edge.id)
				const n=g.nodes[w]
				const labels=n.through.filter(pair=>!pair.includes(edge.id)).flatMap(pair=>{
					const [p,q]=pair.map(i=>byId.get(i))
					return p.lineIds.filter(i=>rows.has(i)&&q.lineIds.includes(i)).map(i=>rows.get(i))
				})
				const root=n.x===s.headPoint[0]&&n.y===s.headPoint[1]
				if(root||labels.length){
					if(root&&labels.length)return
					return {root,labels,path,node:w}
				}
				const next=only(n.through.filter(pair=>pair.includes(edge.id)))?.find(i=>i!==edge.id)
				edge=byId.get(next)
				if(!edge?.lineIds.some(i=>s.lineIds.includes(i)))return
				node=w
			}
		}
		const sides=shaft.map(follow)
		const head=only(sides.filter(p=>p?.root)),staff=only(sides.filter(p=>p&&!p.root))
		if(!head||!staff)continue
		const system=only(r.staves.filter(t=>staff.labels.every(k=>k===t.id+'/0'||k===t.id+'/'+(t.rows.length-1))))
		if(!system)continue
		out.push({item:u.id,stem:s.id,line,joint:v,head,staff,entered:system.id,assigned:s.staff})
	}
	return out
}
module.exports={crossings}

// Only a separate, complete terminal branch can replace the old count.
// Keep the full signal when the remaining ink has no unique reading.
function terminal(ctx,m,s,rest){
	if(rest.length!==1||rest[0].kind!=='trăsătură'||!s.freePoint)return
	const u=ctx.r.unexplained.find(q=>q.kind===rest[0].kind&&q.id===rest[0].id)
	const c=only(u?.stemContacts||[])
	if(c?.at!=='liber'||c.stem!==s.id)return
	const f=only(m.flags.filter(f=>{
		const n=m.notes[f.note],tip=ctx.g.nodes[n.tip]
		return s.lineIds.includes(n.line)&&s.freePoint[0]===tip.x&&s.freePoint[1]===tip.y&&
			f.edges.length===u.edges.length&&f.edges.every(i=>u.edges.includes(i))
	}))
	if(f)return {tip:m.notes[f.note].tip,edges:f.edges}
}
function transfer(ctx,im,m){
	const {r}=ctx,proofs=crossings(ctx,im)
	const available=proofs.filter(p=>!r.signals.some(t=>t.items?.some(i=>i.kind==='trăsătură'&&i.id===p.item)&&
		(t.kind!=='steag-ambiguu'||only(t.stems)!==p.stem)))
	const items=new Set(available.map(p=>p.item))
	for(const u of r.unexplained)if(u.kind==='trăsătură'&&items.has(u.id)){
		u.class='linie-suplimentară'
		u.hypothesis=true
		u.ledgerCrossing=available.find(p=>p.item===u.id)
	}
	for(const stem of new Set(available.map(p=>p.stem))){
		const s=r.stems.find(s=>s.id===stem)
		const proof=available.filter(p=>p.stem===stem)
		const heads=r.heads.filter(h=>s.heads.includes(h.id))
		const staves=[...new Set([s.staff,...proof.map(p=>p.entered),...heads.map(h=>h.staff)])]
		const conflict=staves.length>1
		const prior=[],branches=[]
		for(const t of r.signals){
			if(t.kind!=='steag-ambiguu'||!t.stems.includes(stem))continue
			const rest=t.items.filter(i=>i.kind!=='trăsătură'||!items.has(i.id))
			if(rest.length===t.items.length)continue
			prior.push(t)
			const arm=terminal(ctx,m,s,rest)
			if(arm)branches.push({kind:'steag-ambiguu',stems:[stem],heads:s.heads,flags:1,items:rest,
				source:'pen-ledgers',proof:arm,readings:['fără steag','1 steag'],hypothesis:true})
		}
		if(!prior.length&&!conflict)continue
		const archive={signals:prior,alternatives:s.alternatives,durations:heads.map(h=>Object.hasOwn(h,'duration')?[h.id,h.duration]:[h.id])}
		if(prior.length){
			r.signals=r.signals.filter(t=>!prior.includes(t))
			s.alternatives=s.alternatives.filter(a=>a.source!=='steag')
			if(branches.length)s.alternatives.push({source:'steag',beamCount:1})
			r.signals.push(...branches)
		}
		for(const h of heads)h.duration=null
		r.signals.push({kind:'conflict-linie-suplimentară',stems:[stem],heads:s.heads,proof,archive,
			staves,staffConflict:conflict,hypothesis:true,note:'Traversări între cap și marginea portativului. Durata rămâne deschisă.'})
	}
	return available
}
module.exports.transfer=transfer
