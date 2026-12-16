'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const project=d=>p=>d[0]*p[0]+d[1]*p[1]
const xy=n=>[n.x,n.y]
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),U=project(r.frame.d),V=project(r.frame.n)
	const blocked=new Set([...(r.openBeamContacts||[]).flatMap(p=>p.contacts.map(t=>t.stem)),
		...(r.detachedRuns||[]).flatMap(t=>t.stems),...(r.openFlagRuns||[]).flatMap(t=>t.stems),
		...r.signals.filter(t=>t.kind==='steag-ambiguu').flatMap(t=>t.stems)])
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const claimed=new Set([...r.symbols,...(r.detachedRuns||[])].flatMap(t=>t.edges||[]))
	const tips=new Map()
	for(const n of g.nodes){
		const k=xy(n).join()
		tips.set(k,tips.has(k)?null:n)
	}
	const pixel=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const out=[]
	function trace(staff,path,anchor,beam){
		const points=path.flatMap(t=>t.v===t.e.a?t.e.points:[...t.e.points].reverse())
		const a=U(points[0]),b=U(points.at(-1)),side=Math.sign(b-a)
		if(!side||!supported(path.map(t=>t.e),g.nodes,im))return
		const ss=r.stems.filter(s=>s.staff===staff&&s.freePoint).sort((x,y)=>side*(U(x.freePoint)-U(y.freePoint)))
		const inner=ss.filter(s=>(U(s.freePoint)-a)*side>0&&(b-U(s.freePoint))*side>0)
		const left=ss.filter(s=>(U(s.freePoint)-a)*side<=0).at(-1)
		const right=ss.find(s=>(U(s.freePoint)-b)*side>=0)
		if(!inner.length||!left||!right||anchor&&anchor!==right)return
		const group=[left,...inner,...(anchor?[]:[right])]
		if(r.barlines.some(t=>t.staves.includes(staff)&&(t.U-U(left.freePoint))*side>=0&&(U(right.freePoint)-t.U)*side>=0))return
		const contacts=[]
		for(const s of group){
			const tip=tips.get(s.freePoint.join())
			if(!tip||!s.headPoint||!s.heads.length||s.beams.length||s.beamCount||s.alternatives?.length||blocked.has(s.id)||s.dir!==left.dir||anchor&&s.dir!==anchor.dir)return
			const u=U(s.freePoint),hits=[]
			if(s===left||s===right)hits.push(s===left?points[0]:points.at(-1))
			else for(let i=1;i<points.length;i++){
				const x=points[i-1],y=points[i]
				if((U(x)<=u)===(U(y)<=u))continue
				const t=(u-U(x))/(U(y)-U(x))
				hits.push(x.map((v,k)=>v+t*(y[k]-v)))
			}
			const point=only(hits)
			if(!point||!pixel(s.freePoint)||!pixel(point)||(V(point)-V(s.freePoint))*(V(s.freePoint)-V(s.headPoint))<=0)return
			const paper=sampled({points:[s.freePoint,point]}).points.filter(t=>!pixel(t))
			if(!paper.length)return
			contacts.push({stem:s.id,tip:tip.id,point,paper})
		}
		const ids=path.map(t=>t.e.id)
		out.push({staff,edges:ids,contacts,stems:group.map(s=>s.id),optional:[],...(beam?{beam:beam.id,anchor:anchor.id,arm:ids[0],leaf:path[0].v}:{})})
	}
	for(const t of r.unexplained){
		if(t.kind!=='trăsătură'||t.class||t.staves?.length!==1||!t.edges?.length||!t.touches||
			['stems','heads','beams','barlines','masses'].some(k=>t.touches[k].length)||t.edges.some(i=>claimed.has(i)))continue
		const line=only(t.lineIds.filter(k=>!rows.has(k)&&!used.has(k)))
		if(line===undefined||!t.edges.every(i=>edges.get(i).includes(line)))continue
		const es=t.edges.map(i=>g.edges[i]),ends=[...new Set(es.flatMap(e=>[e.a,e.b]))].filter(i=>at.get(i).length===1)
		if(ends.length!==2)continue
		const path=[]
		let v=ends[0]
		while(v!==ends[1]){
			const e=only(at.get(v).filter(e=>es.includes(e)&&!path.some(q=>q.e===e)))
			if(!e)break
			path.push({e,v})
			v=e.a+e.b-v
		}
		if(v===ends[1]&&path.length===es.length)trace(t.staves[0],path)
	}
	for(const b of r.beams){
		if(b.stems.length<2||b.multiplicity||b.optionalRung!==undefined||r.openBeamContacts?.some(t=>t.beam===b.id))continue
		const base=r.stems.filter(s=>b.stems.includes(s.id))
		if(!base.length||base.some(s=>!s.freePoint||s.staff!==base[0].staff||s.dir!==base[0].dir))continue
		const owns=e=>edges.get(e.id).some(k=>b.lineIds.includes(k)&&!rows.has(k))
		for(const e of g.edges.filter(owns)){
			const leaf=only([e.a,e.b].filter(v=>at.get(v).length===1&&!g.nodes[v].masses.length))
			if(leaf===undefined)continue
			const path=[{e,v:leaf}]
			let v=e.a+e.b-leaf
			while(!base.some(s=>tips.get(s.freePoint.join())?.id===v)){
				const next=only(at.get(v).filter(t=>owns(t)&&!path.some(q=>q.e===t)))
				if(!next||g.nodes[v].masses.length)break
				path.push({e:next,v})
				v=next.a+next.b-v
			}
			const anchor=only(base.filter(s=>tips.get(s.freePoint.join())?.id===v))
			if(anchor)trace(anchor.staff,path,anchor,b)
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stems.some(i=>q.stems.includes(i))||p.edges.some(i=>q.edges.includes(i)))))
}
function apply({relations:r},p){
	const heads=r.heads.filter(h=>h.stems.some(i=>p.stems.includes(i)))
	const prior=structuredClone(heads)
	for(const h of heads)h.duration=null
	if(p.beam===undefined)(r.detachedRuns??=[]).push(p)
	else (r.openBeamContacts??=[]).push(p)
	r.signals.push({kind:'grindă-ambiguă',source:'pen-beam-fringe',stems:p.stems,heads:heads.map(h=>h.id),prior,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
