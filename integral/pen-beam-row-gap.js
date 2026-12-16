'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const only=xs=>xs.length===1?xs[0]:undefined
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const points=new Map()
	for(const n of g.nodes){
		const k=xy(n).join()
		points.set(k,points.has(k)?null:n.id)
	}
	const tip=s=>points.get(s.freePoint?.join())
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const ink=([x,y])=>!!im.v[Math.round(y)*im.width+Math.round(x)]
	const busy=new Set([...(r.openBeamContacts||[]).flatMap(p=>p.contacts.map(t=>t.stem)),
		...(r.detachedRuns||[]).flatMap(t=>t.stems),...(r.openFlagRuns||[]).flatMap(t=>t.stems),
		...r.signals.filter(t=>t.kind==='steag-ambiguu'||t.source==='pen-beam-splice').flatMap(t=>t.stems)])
	for(const b of r.beams){
		if(b.stems.length<2||b.multiplicity||b.optionalRung!==undefined||r.openBeamContacts?.some(t=>t.beam===b.id))continue
		const base=r.stems.filter(s=>b.stems.includes(s.id))
		if(base.length!==b.stems.length||base.some(s=>s.staff!==base[0].staff||!s.beams.includes(b.id)||tip(s)==null))continue
		const staff=base[0].staff,st=r.staves.find(t=>t.id===staff)
		const ordered=r.stems.filter(s=>s.staff===staff&&s.freePoint).sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		for(const step of [-1,1]){
			const seq=step===1?ordered:[...ordered].reverse()
			const k=seq.findLastIndex(s=>base.includes(s))
			const a=seq[k],prev=seq[k-1],s=seq[k+1]
			if(!s||!base.includes(prev)||tip(s)==null||busy.has(s.id)||s.beams.length||s.beamCount||s.alternatives?.length||!s.heads.length)continue
			if(!s.heads.every(i=>r.heads.some(h=>h.id===i&&h.staff===staff&&only(h.stems)===s.id)))continue
			const u=U(a.freePoint),w=U(s.freePoint)
			if((w-u)*step<=0||r.barlines.some(t=>t.staves.includes(staff)&&(t.U-u)*step>=0&&(w-t.U)*step>=0))continue
			const fork=at.get(tip(s))||[]
			const leaves=fork.map(e=>e.a+e.b-tip(s)).filter(i=>i!==points.get(s.headPoint?.join())&&at.get(i).length===1&&!g.nodes[i].masses.length)
			if(!fork.length||leaves.length!==fork.length-1||!supported(fork,g.nodes,im))continue
			const start=tip(a),back=only(at.get(start).filter(e=>e.a+e.b-start===tip(prev)))
			if(!back)continue
			const pair=only(g.nodes[start].through.filter(t=>t.includes(back.id)))
			if(!pair)continue
			const arm=g.edges[pair.find(i=>i!==back.id)]
			const end=arm.a+arm.b-start,next=only(at.get(end).filter(t=>t!==arm))
			if(!next||!supported([back,arm],g.nodes,im))continue
			const row=only(st.rows.filter(row=>row.lineIds.some(i=>edges.get(back.id).includes(i)&&edges.get(arm.id).includes(i))&&
				row.lineIds.some(i=>edges.get(next.id).includes(i)&&!edges.get(arm.id).includes(i))))
			if(!row)continue
			const point=xy(g.nodes[end]),far=xy(g.nodes[next.a+next.b-end])
			if((U(point)-u)*step<=0||(U(far)-U(point))*step<=0||(U(far)-w)*step<=0)continue
			const samples=sampled({points:[s.freePoint,point]}).points
			const paper=samples.filter(t=>!ink(t))
			if(!ink(samples[0])||!ink(samples.at(-1))||!paper.length||samples.filter((t,i)=>i&&!ink(t)&&ink(samples[i-1])).length!==1)continue
			out.push({staff,beam:b.id,anchor:a.id,peer:prev.id,edges:[back.id,arm.id],end,leaves,
				stems:[s.id],contacts:[{stem:s.id,tip:tip(s),point,paper}]})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stems[0]===q.stems[0]||p.beam===q.beam)))
}
function apply({relations:r},p){
	const heads=r.heads.filter(h=>h.stems.includes(p.stems[0]))
	const prior=structuredClone(heads)
	for(const h of heads)h.duration=null
	r.openBeamContacts??=[]
	r.openBeamContacts.push(p)
	r.signals.push({kind:'grindă-ambiguă',source:'pen-beam-row-gap',stems:p.stems,heads:heads.map(h=>h.id),prior,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
