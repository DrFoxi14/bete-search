'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const ends=e=>[e.a,e.b]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const strokes=new Map(r.unexplained.filter(t=>t.kind==='trăsătură').map(t=>[t.id,t]))
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const site=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))?.id
	const pair=(v,a,b)=>g.nodes[v].through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const clean=t=>t?.edges?.length&&t.touches&&!t.class&&t.assignedStem==null&&!t.touches.heads.length&&!t.touches.beams.length&&!t.touches.barlines.length
	const free=new Map()
	for(const t of strokes.values())if(clean(t)&&!used.has(t.id)&&!t.touches.stems.length&&!t.touches.masses.length){
		for(const i of t.edges)free.set(i,free.has(i)?null:t)
	}
	for(const f of flags){
		if(f.source!=='separat'||f.items.length<2)continue
		const s=r.stems.find(t=>t.id===only(f.stems))
		if(!s?.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const h=r.heads.find(q=>q.id===only(f.heads)),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!h||s.heads[0]!==h.id||only(h.stems)!==s.id||s.staff!==h.staff)continue
		if(flags.some(q=>q!==f&&q.stems?.includes(s.id)))continue
		if(r.signals.some(q=>q!==f&&q.items?.some(u=>f.items.some(t=>t.id===u.id&&t.kind===u.kind))))continue
		const parts=f.items.filter(t=>t.kind==='trăsătură').map(t=>strokes.get(t.id))
		if(!parts.every(t=>clean(t)&&t.touches.stems.every(i=>i===s.id)))continue
		const tip=site(s.freePoint),base=site(s.headPoint)
		if(tip===undefined||base===undefined||tip===base)continue
		const shaft=span(g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))),[tip,base])
		if(!shaft)continue
		const main=shaft.route.map(t=>only(t.edges))
		const es=parts.flatMap(t=>t.edges.map(i=>g.edges[i]))
		if(main.includes(undefined)||!supported(main,g.nodes,im)||es.some(e=>main.includes(e)))continue
		const arms=v=>at.get(v).filter(e=>es.includes(e))
		const leaf=v=>at.get(v).length===1&&!g.nodes[v].masses.length
		const stroke=e=>only(parts.filter(t=>t.edges.includes(e.id)))
		const push=(mode,groups,proof,extra={})=>{
			if(!proof.every(e=>supported([e],g.nodes,im)))return
			out.push({mode,stem:s.id,head:h.id,groups:groups.map(a=>a.map(t=>t.id)),edges:proof.map(e=>e.id),...extra})
		}
		// A continuation through the shaft tip bifurcates again before
		// terminating. Its two departing leaves have different roots.
		if(f.flags===1&&parts.length===f.items.length&&arms(tip).length===2){
			for(const a of arms(tip)){
				const b=only(arms(tip).filter(e=>e!==a)),v=other(a,tip)
				if(!leaf(other(b,tip))||!pair(tip,a,b)||arms(v).length!==3)continue
				const tail=only(arms(v).filter(e=>e!==a&&pair(v,a,e)))
				const side=only(arms(v).filter(e=>e!==a&&e!==tail))
				if(!tail||!side||!leaf(other(tail,v))||!leaf(other(side,v)))continue
				if(!es.every(e=>[a,b,tail,side].includes(e))||!supported(es,g.nodes,im))continue
				const inner=stroke(b),outer=stroke(side)
				if(!inner||!outer||inner===outer||stroke(a)!==inner||stroke(tail)!==inner)continue
				push('fork',[[outer],[inner]],es)
			}
		}
		// A separate continuous stroke crosses both the flag and the
		// shaft. Keep the stroke as an alternative, without naming it.
		if(f.flags===2&&parts.length===f.items.length){
			const first=only(arms(tip))
			if(!first)continue
			const j=other(first,tip),cross=only(parts.filter(t=>t.edges.some(i=>ends(g.edges[i]).includes(j))&&
				t.edges.some(i=>ends(g.edges[i]).some(v=>shaft.vertices.slice(1,-1).includes(v)))))
			if(!cross||cross.edges.includes(first.id))continue
			const X=cross.edges.map(i=>g.edges[i]),rest=es.filter(e=>!X.includes(e))
			const k=only(shaft.vertices.slice(1,-1).filter(v=>X.some(e=>ends(e).includes(v))))
			if(k===undefined||!supported(X,g.nodes,im)||!supported(rest,g.nodes,im))continue
			const passes=(v,a)=>{const hit=at.get(v).filter(e=>a.includes(e));return hit.length===2&&pair(v,...hit)}
			if(!passes(k,main)||!passes(k,X)||!passes(j,X)||!X.some(e=>ends(e).includes(k)&&ends(e).includes(j)))continue
			const end=only([...new Set(rest.flatMap(ends))].filter(leaf))
			const path=end!==undefined&&span(rest,[tip,end])
			if(!path||path.route.length!==rest.length||!path.vertices.includes(j))continue
			push('crossing',[parts.filter(t=>t!==cross)],es,{crossing:cross.id})
		}
		// The outer arm leaves a common mass, follows a staff segment
		// and resumes on a free path. The inner arm reaches an earlier row.
		const mass=only(f.items.filter(t=>t.kind==='masă'))
		if(f.flags!==1||!mass||parts.length!==2)continue
		const m=g.masses.find(t=>t.id===mass.id)
		if(!m?.nodes.includes(tip)||!m.runs.length||!m.runs.every(([y,a,b])=>{
			for(let x=a;x<=b;x++)if(!im.v[y*im.width+x])return false
			return true
		}))continue
		const row=e=>only(staff.rows.flatMap((t,i)=>edges.get(e.id).some(k=>t.lineIds.includes(k))?[i]:[]))
		for(const trunk of parts){
			const inner=only(parts.filter(t=>t!==trunk))
			const root=g.edges[only(trunk.edges)]
			if(!root)continue
			const v=only(ends(root).filter(j=>!m.nodes.includes(j)))
			if(v===undefined||!m.nodes.includes(other(root,v)))continue
			const innerPath=inner.edges.map(i=>g.edges[i])
			if(!innerPath.some(e=>ends(e).some(leaf))||!innerPath.some(e=>ends(e).some(i=>m.nodes.includes(i))))continue
			for(const bridge of at.get(v).filter(e=>e!==root&&row(e)!==undefined)){
				const j=other(bridge,v),level=row(bridge)
				if(![j,v].every(i=>at.get(i).some(e=>e!==bridge&&row(e)===level&&pair(i,e,bridge))))continue
				const pass=only(at.get(j).filter(e=>free.get(e.id)&&e.lineIds.some(k=>bridge.lineIds.includes(k))))
				if(!pass)continue
				const y=other(pass,j),exit=only(at.get(y).filter(e=>e!==pass&&free.get(e.id)&&leaf(other(e,y))&&
					e.lineIds.some(k=>pass.lineIds.includes(k)&&bridge.lineIds.includes(k))))
				if(!exit)continue
				const selected=[...new Set([free.get(pass.id),free.get(exit.id)])]
				if(!selected.every(t=>t.edges.every(i=>[pass.id,exit.id].includes(i))))continue
				const previous=only(inner.touches.rows)
				if(!previous||previous[0]!==s.staff||previous[1]===level||!at.get(y).some(e=>row(e)===previous[1]))continue
				if(!supported([root,bridge,pass,exit],g.nodes,im)||!supported(innerPath,g.nodes,im))continue
				push('row-bridge',[[trunk,...selected],[inner]],[...es,bridge,pass,exit],{mass:m.id,bridge:bridge.id})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||q.edges.some(i=>p.edges.includes(i)))))
}
function apply({relations:r},p){
	const i=r.signals.findIndex(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem))
	const prior=r.signals[i],h=r.heads.find(t=>t.id===p.head)
	const replacement=p.groups.map((ids,j)=>({kind:'steag-ambiguu',source:'pen-flag-crossing',stems:[p.stem],heads:[p.head],
		flags:j+1,items:ids.map(id=>({kind:'trăsătură',id})),proof:p,hypothesis:true,
		...(j?{}:{prior,priorLevel:prior.flags,priorDuration:h.duration})}))
	r.signals.splice(i,1,...replacement)
	h.duration=null
	h.hypothesis=true
}
module.exports={candidates,apply}
