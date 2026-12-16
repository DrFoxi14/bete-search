'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const point=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură')
	const free=strokes.filter(t=>!used.has(t.id)&&!t.class&&t.assignedStem==null&&
		!['heads','beams','barlines'].some(k=>t.touches?.[k]?.length)&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	for(const st of r.staves){
		const row=es=>only(st.rows.flatMap((q,i)=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
		const loose=free.filter(t=>t.staves.includes(st.id))
		for(const s of r.stems.filter(s=>s.staff===st.id&&s.heads.length===1&&s.freePoint&&s.headPoint&&!s.beams.length&&!s.beamCount)){
			const tip=point(s.freePoint),h=r.heads.find(q=>q.id===s.heads[0])
			if(!tip||!h||h.hollow||only(h.stems)!==s.id)continue
			const marks=r.signals.filter(t=>t.stems?.includes(s.id)&&t.kind==='steag-ambiguu')
			function record(paths,proof,mass){
				if(!paths.every(path=>path.length&&supported(path,g.nodes,im)))return
				if(mass&&!pixels(mass).every(([x,y])=>im.v[y*im.width+x]))return
				const ids=proof.map(e=>e.id)
				if(new Set(ids).size!==ids.length||r.symbols.some(q=>q.edges?.some(i=>ids.includes(i))))return
				out.push({staff:st.id,stem:s.id,head:h.id,edges:ids,paths:paths.map(path=>path.map(e=>e.id)),
					...(mass?{mass:mass.id,prior:marks[0].flags}:{})})
			}
			const old=only(marks)
			if(old?.source==='separat'&&old.flags>1&&only(old.stems)===s.id){
				const m=g.masses[only(old.items.filter(i=>i.kind==='masă'))?.id]
				if(!m)continue
				const parts=old.items.filter(i=>i.kind==='trăsătură').map(i=>strokes.find(t=>t.id===i.id))
				const path=parts.flatMap(t=>t.edges.map(i=>g.edges[i]))
				const touches=e=>m.nodes.includes(e.a)||m.nodes.includes(e.b)
				if(m.nodes.includes(tip.id)){
					const inner=only(path.filter(e=>!touches(e)&&[g.nodes[e.a],g.nodes[e.b]].some(n=>leaf(n)&&arms(other(n,e)).some(q=>q!==e&&edges.get(q.id).some(k=>s.lineIds.includes(k))))))
					if(!inner)continue
					const j=leaf(g.nodes[inner.a])?g.nodes[inner.b]:g.nodes[inner.a]
					const sides=arms(j).filter(e=>e!==inner)
					if(sides.length!==2||!pair(j,...sides)||!sides.every(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))continue
					const outer=path.filter(e=>e!==inner)
					if(!outer.some(touches)||!outer.some(e=>leaf(g.nodes[e.a])||leaf(g.nodes[e.b])))continue
					record([outer,[inner]],path,m)
				}else{
					const shaft=only(arms(tip).filter(touches))
					if(!shaft||!m.through.some(p=>p.includes(shaft.id)))continue
					const inner=path.filter(touches),outer=path.filter(e=>!touches(e))
					if(!inner.some(e=>leaf(g.nodes[e.a])||leaf(g.nodes[e.b]))||!outer.some(e=>arms(tip).includes(e)))continue
					if(!m.through.some(p=>inner.every(e=>p.includes(e.id))))continue
					if(!g.faces.some(f=>[...outer,shaft].every(e=>f.boundary.edges.includes(e.id))&&inner.some(e=>f.boundary.edges.includes(e.id))))continue
					if(!supported([shaft,...outer],g.nodes,im))continue
					record([outer,inner],[...path,shaft],m)
				}
			}
			if(marks.length||!s.inkPath?.edges?.length)continue
			const shaft=s.inkPath.edges.map(i=>g.edges[i]),first=only(arms(tip).filter(e=>shaft.includes(e)))
			if(!first||!supported(shaft,g.nodes,im))continue
			const base=other(tip,first)
			const parts=loose.filter(t=>!t.touches.stems.length||only(t.touches.stems)===s.id)
			const ids=new Set(parts.flatMap(t=>t.edges)),unused=e=>ids.has(e.id)
			if(base.degree===3&&tip.degree===4){
				const inner=only(arms(base).filter(e=>unused(e)&&!shaft.includes(e)))
				if(!inner||!pair(base,...arms(base).filter(e=>e!==inner)))continue
				const corner=other(base,inner)
				if(corner.degree!==2)continue
				const arc=only(arms(corner).filter(e=>e!==inner&&unused(e)))
				if(!arc)continue
				const fork=other(corner,arc)
				const link=only(arms(fork).filter(e=>e!==arc&&pair(fork,e,arc)&&unused(e)))
				if(!link||fork.degree!==3)continue
				const n=other(fork,link)
				const start=only(arms(n).filter(e=>e!==link&&other(n,e)===tip))
				if(!start||n.degree!==2||!g.faces.some(f=>[start,link,arc,inner,first].every(e=>f.boundary.edges.includes(e.id))))continue
				const proof=[first,start,link,arc,inner]
				if(supported(proof,g.nodes,im))record([[start,link,arc],[inner]],proof)
			}
			if(!leaf(tip)||base.degree!==4||shaft.length!==2||!pair(base,...shaft))continue
			const sides=arms(base).filter(e=>!shaft.includes(e))
			if(!pair(base,...sides))continue
			const barriers=r.heads.filter(q=>q.staff===st.id&&q!==h).map(U).concat(r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U))
			const within=p=>barriers.every(u=>(U(h)-u)*(U(p)-u)>0)
			for(const t of parts){
				if(t.edges.length!==2)continue
				const [a,b]=t.edges.map(i=>g.edges[i])
				const j=only([g.nodes[a.a],g.nodes[a.b]].filter(n=>arms(n).includes(b)))
				if(!j||j.degree!==3||!pair(j,a,b)||!within(j))continue
				const back=only(arms(j).filter(e=>e!==a&&e!==b))
				if(!back||Math.abs(row([back])-row(sides))!==1)continue
				for(const e of [a,b]){
					const start=other(j,e),corner=other(j,e===a?b:a)
					if(start.degree!==2||corner.degree!==2||!within(start)||!within(corner))continue
					const along=only(arms(start).filter(q=>q!==e))
					const arc=only(arms(corner).filter(q=>!t.edges.includes(q.id)&&unused(q)))
					if(!arc||!along||row([back,along])==null)continue
					const end=other(corner,arc),tips=arms(end).filter(q=>q!==arc)
					if(tips.length!==2||!tips.every(q=>unused(q)&&leaf(other(end,q)))||!within(end))continue
					if((U(start)-U(tip))*(U(tip)-U(h))<=0||(U(j)-U(start))*(U(start)-U(h))<=0)continue
					record([[a,b,arc,...tips]],[...shaft,a,b,arc,...tips])
				}
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const source='pen-curl-levels'
	const index=r.signals.findIndex(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem))
	const prior=r.signals[index]
	if(prior?.flags!==p.prior)throw Error('Stale branch inventory')
	const head=r.heads.find(h=>h.id===p.head),stem=r.stems.find(s=>s.id===p.stem)
	const history={duration:head.duration,alternatives:stem.alternatives,...(prior?{signal:prior}:{})}
	head.duration=null
	stem.alternatives=p.paths.map((_,i)=>({source:'steag',beamCount:i+1}))
	const item=edge=>{
		const kind='trăsătură',old=r.unexplained.find(q=>q.kind===kind&&only(q.edges)===edge)
		if(old)return {kind,id:old.id}
		const id=1+Math.max(-1,...r.unexplained.map(q=>q.id))
		r.unexplained.push({id,source,kind,edges:[edge],lineIds:res.graph.edges[edge].lineIds,staves:[p.staff]})
		return {kind,id}
	}
	const signals=p.paths.map((path,i)=>({kind:'steag-ambiguu',source,heads:[p.head],stems:[p.stem],flags:i+1,
		items:path.map(item),proof:p,hypothesis:true,...(i?{}:{history})}))
	if(prior)r.signals.splice(index,1,...signals)
	else r.signals.push(...signals)
}
module.exports.apply=apply
