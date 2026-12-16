'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const dot=([a,b],[x,y])=>a*x+b*y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p)
	for(const s of r.stems){
		if(s.heads.length||!s.headPoint||!s.freePoint||!s.inkPath)continue
		const tip=g.nodes[s.inkPath.to]
		if(!tip||tip.masses.length||tip.x!==s.headPoint[0]||tip.y!==s.headPoint[1])continue
		const last=only(at.get(tip.id)||[])
		if(!last||!s.inkPath.edges.includes(last.id))continue
		const st=r.staves.find(t=>t.id===s.staff)
		const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
		const path=s.inkPath.edges.map(i=>g.edges[i]),rails=[],rows=[]
		let v=tip.id,e=last
		while(e){
			v=end(e,v)
			const through=only(g.nodes[v].through.filter(pair=>pair.includes(e.id)))
			if(!through)break
			const pair=only(g.nodes[v].through.filter(a=>a!==through))
			if(!pair)break
			const rail=pair.map(k=>g.edges[k])
			const row=only(st.rows.filter(t=>rail.every(q=>on(q,t))))
			if(!row)break
			rows.push(st.rows.indexOf(row))
			rails.push(...rail)
			e=only(path.filter(q=>q!==e&&through.includes(q.id)))
		}
		if(rows.length<2||Math.abs(rows[0]-rows[1])!==1)continue
		const dir=rows[0]-rows[1],u=U(s.headPoint),y=V(s.headPoint)
		if(dir*(y-V(s.freePoint))<=0)continue
		const heads=r.heads.filter(h=>h.staff===s.staff)
		for(const h of heads){
			const old=only(r.stems.filter(t=>t.id===only(h.stems)))
			if(!old||only(old.heads)!==h.id||old.beams.length||old.beamCount||!old.freePoint||!old.headPoint)continue
			const p=[h.x,h.y],w=U(p)
			if(dir*(V(p)-y)<=0||dir*(V(old.freePoint)-V(p))<=0)continue
			const band=st.rows.filter(row=>dir*(V(p)-row.a-row.b*w)>0).length
			const start=st.rows.filter(row=>dir*(y-row.a-row.b*u)>0).length
			if(band<start||band>start+1)continue
			const between=x=>Math.min(w,u)<=x&&x<=Math.max(w,u)
			if(heads.some(t=>t!==h&&between(U([t.x,t.y])))||r.barlines.some(b=>b.staves.includes(s.staff)&&between(b.U)))continue
			const signals=r.signals.filter(t=>t.stems?.includes(old.id)||t.heads?.includes(h.id))
			if(signals.some(t=>!['tijă-curată-gol','steag-ambiguu'].includes(t.kind)||only(t.stems)!==old.id))continue
			const mass=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y&&!m.nodes.length))
			const root=only(g.nodes.filter(n=>n.x===old.headPoint[0]&&n.y===old.headPoint[1]))
			const loops=root?(at.get(root.id)||[]).filter(q=>q.a===q.b):[]
			if(!mass&&!loops.length)continue
			if(mass&&!mass.runs.some(([y,x])=>im.v[y*im.width+x]))continue
			const proof=[...new Set([...path,...rails,...loops])]
			if(!proof.every(q=>supported([q],g.nodes,im)))continue
			const bridge=only(r.signals.filter(t=>t.kind==='punte-deschisă'&&t.stems.includes(s.id)&&only(t.near||[])===old.id))
			const extensions=[]
			if(bridge&&!s.beams.length&&!s.beamCount){
				for(const b of r.beams){
					if(b.parent!=null||b.optionalRung!=null||b.multiplicity||b.stems.length<2||
						!b.stems.every(i=>bridge.stems.includes(i))||bridge.stems.length!==b.stems.length+1)continue
					const free=g.nodes[s.inkPath.from],lead=only(at.get(free.id)||[])
					if(!lead||!path.includes(lead))continue
					const cross=end(lead,free.id)
					for(const rail of rails.filter(q=>q.a===cross||q.b===cross)){
						const neighbor=end(rail,cross)
						for(const anchor of r.stems.filter(t=>b.stems.includes(t.id)&&t.beams.includes(b.id)&&t.staff===s.staff)){
							for(const arm of at.get(neighbor).filter(q=>edges.get(q.id).some(i=>anchor.lineIds.includes(i)))){
								const j=end(arm,neighbor),lo=U([g.nodes[j].x,g.nodes[j].y]),hi=U(s.freePoint)
								if(!anchor.freePoint||anchor.freePoint[0]!==g.nodes[j].x||anchor.freePoint[1]!==g.nodes[j].y)continue
								for(const q of at.get(j).filter(q=>on(q,b))){
									const n=g.nodes[end(q,j)],x=U([n.x,n.y])
									if(n.masses.length||at.get(n.id).length!==1||(x-lo)*(x-hi)>=0)continue
									if(supported([q,arm],g.nodes,im))extensions.push({beam:b.id,edges:[q.id,arm.id]})
								}
							}
						}
					}
				}
			}
			const extension=only(extensions)||null
			out.push({stem:s.id,head:h.id,prior:old.id,staff:s.staff,rows,edges:proof.map(q=>q.id),mass:mass?.id??null,extension})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.stem===p.stem||q.head===p.head)))
}
function apply({relations:r},p){
	const stem=r.stems.find(s=>s.id===p.stem),old=r.stems.find(s=>s.id===p.prior),h=r.heads.find(t=>t.id===p.head)
	const signals=r.signals.filter(t=>t.stems?.includes(old.id)||t.heads?.includes(h.id))
	const links=r.links.headStem.filter(t=>t.headId===h.id||t.stemId===old.id)
	const touches=r.unexplained.filter(t=>t.touches?.stems?.includes(old.id)||t.stemContacts?.some(q=>q.stem===old.id))
	const near=r.signals.filter(t=>t.near?.includes(old.id))
	const beam=p.extension&&r.beams.find(b=>b.id===p.extension.beam)
	const prior=structuredClone({stem:old,head:h,target:stem,signals,links,touches,near,beam})
	for(const t of near)t.near=t.near.filter(i=>i!==old.id)
	if(beam){
		beam.optionalRung=stem.id
		beam.stems.push(stem.id)
		stem.beams.push(beam.id)
		stem.alternatives.push({source:'pen-opposed-tip',beamCount:1})
		r.links.beamStem.push({stemId:stem.id,beamId:beam.id,contact:'gap',hypothesis:true})
	}
	for(const t of touches){
		if(t.touches?.stems)t.touches.stems=t.touches.stems.filter(id=>id!==old.id)
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(q=>q.stem!==old.id)
	}
	r.stems=r.stems.filter(t=>t!==old)
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.links.headStem=r.links.headStem.filter(t=>!links.includes(t))
	stem.heads.push(h.id)
	h.stems=[stem.id]
	h.duration=null
	h.hypothesis=true
	if(p.mass===null){
		h.hollow=null
		h.alternatives=[...h.alternatives||[],{fill:'unresolved'}]
	}
	r.links.headStem.push({headId:h.id,stemId:stem.id,contact:'gap',hypothesis:true})
	r.signals.push({source:'pen-opposed-tip',kind:'cap-ambiguu',heads:[h.id],stems:[stem.id],proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
