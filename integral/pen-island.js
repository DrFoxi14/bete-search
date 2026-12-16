'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
const project=d=>p=>d[0]*p[0]+d[1]*p[1]
const only=a=>a.length===1?a[0]:undefined

// Contract terminal forks only for ordering. Retain all edges as evidence.
function islands(g,at,free,im){
	const seen=new Set(),out=[]
	for(const leaf of g.nodes){
		if(leaf.degree!==1||seen.has(leaf.id))continue
		const vertices=new Set([leaf.id]),component=new Set()
		for(const v of vertices){
			seen.add(v)
			for(const e of at.get(v)){
				component.add(e)
				vertices.add(other(e,v))
			}
		}
		if(component.size+1!==vertices.size||[...vertices].some(v=>g.nodes[v].masses.length)||![...component].every(free))continue
		const core=[...component].filter(e=>![e.a,e.b].some(v=>g.nodes[v].degree===1&&g.nodes[other(e,v)].degree>2))
		const ends=[...vertices].filter(v=>core.filter(e=>e.a===v||e.b===v).length===1)
		if(ends.length!==2||!supported([...component],g.nodes,im))continue
		const points=[],path=[]
		let v=ends[0]
		while(v!==ends[1]){
			const e=core.find(t=>t!==path.at(-1)&&(t.a===v||t.b===v))
			if(!e)break
			path.push(e)
			points.push(...(e.a===v?e.points:[...e.points].reverse()))
			v=other(e,v)
		}
		if(path.length===core.length)out.push({ends,points,path:path.map(t=>t.id),edges:[...component].map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out
}

function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),U=project(r.frame.d),V=project(r.frame.n)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const claimed=new Set([...rows,...r.beams.flatMap(b=>b.lineIds),...r.stems.flatMap(s=>s.lineIds)])
	const free=e=>edges.get(e.id).length&&edges.get(e.id).every(k=>!claimed.has(k))
	const paths=islands(g,at,free,im),out=[]
	const pixel=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const excluded=new Set([...(r.openFlagRuns||[]).flatMap(t=>t.stems),
		...(r.openBeamContacts||[]).flatMap(t=>t.contacts.map(c=>c.stem)),
		...r.signals.filter(t=>t.kind==='steag-ambiguu').flatMap(t=>t.stems)])
	const tips=new Map()
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||!s.heads.length||s.beams.length||s.beamCount||s.alternatives?.length||excluded.has(s.id))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(tip)tips.set(s.id,tip.id)
	}
	for(const staff of r.staves){
		const ss=r.stems.filter(s=>s.staff===staff.id&&s.freePoint).sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		for(const row of staff.rows){
			const on=e=>edges.get(e.id).some(k=>row.lineIds.includes(k))
			const ports=ss.map(s=>{
				const v=tips.get(s.id)
				if(v===undefined)return
				const choices=[]
				for(const e of at.get(v)||[]){
					if(on(e))continue
					const w=other(e,v),owns=q=>edges.get(q.id).some(k=>s.lineIds.includes(k))
					if(owns(e)&&at.get(v).some(on))choices.push({root:v,shaft:[e.id]})
					if(!at.get(w).some(on))continue
					for(const pair of g.nodes[w].through.filter(t=>t.includes(e.id))){
						const q=g.edges[pair.find(k=>k!==e.id)]
						if(q&&owns(q)&&!on(q))choices.push({root:w,shaft:[q.id,e.id]})
					}
				}
				const port=only(choices)
				if(port)return {...port,stem:s.id,tip:v}
			})
			if(!ports.some(t=>t&&t.root===t.tip)||!ports.some(t=>t&&t.root!==t.tip))continue
			for(const c of paths){
				const [lo,hi]=c.ends.map(i=>U(xy(g.nodes[i]))).sort((a,b)=>a-b)
				const indices=ss.flatMap((s,i)=>U(s.freePoint)>lo&&U(s.freePoint)<hi?[i]:[])
				if(indices.length<2||indices.some(i=>!ports[i]))continue
				const join=(i,j)=>ports[i]&&ports[j]&&only(at.get(ports[i].root).filter(e=>on(e)&&other(e,ports[i].root)===ports[j].root))
				// A row ending at the two adjacent shaft tips can bracket
				// the leaf. The outside tip remains an optional member.
				const optional=[]
				for(const [i,d] of [[indices[0],-1],[indices.at(-1),1]]){
					if(ports[i].tip!==ports[i].root||!join(i,i+d)||ports[i+d].tip!==ports[i+d].root)continue
					optional.push(ss[i+d].id)
					if(d<0)indices.unshift(i+d)
					else indices.push(i+d)
				}
				const selected=indices.map(i=>ports[i])
				if(!selected.some(t=>t.root===t.tip)||!selected.some(t=>t.root!==t.tip))continue
				const rail=indices.slice(1).map(i=>join(i-1,i))
				if(rail.some(e=>!e)||!supported([...rail,...selected.flatMap(t=>t.shaft.map(i=>g.edges[i]))],g.nodes,im))continue
				const left=Math.min(lo,U(ss[indices[0]].freePoint)),right=Math.max(hi,U(ss[indices.at(-1)].freePoint))
				if(r.barlines.some(t=>t.staves.includes(staff.id)&&left<t.U&&t.U<right))continue
				const contacts=[]
				for(const i of indices){
					const s=ss[i],u=U(s.freePoint),hits=[]
					if(optional.includes(s.id))hits.push(xy(g.nodes[c.ends.find(k=>U(xy(g.nodes[k]))===(u<=lo?lo:hi))]))
					else for(let j=1;j<c.points.length;j++){
						const a=c.points[j-1],b=c.points[j]
						if((U(a)<=u)===(U(b)<=u))continue
						const t=(u-U(a))/(U(b)-U(a))
						hits.push(a.map((x,k)=>x+t*(b[k]-x)))
					}
					if(hits.length!==1||!pixel(s.freePoint)||!pixel(hits[0]))continue
					if((V(hits[0])-V(s.freePoint))*(V(s.freePoint)-V(s.headPoint))<=0)continue
					const paper=sampled({points:[s.freePoint,hits[0]]}).points.filter(q=>!pixel(q))
					if(paper.length)contacts.push({...ports[i],point:hits[0],paper})
				}
				if(contacts.length!==indices.length)continue
				out.push({staff:staff.id,edges:c.edges,path:c.path,ends:c.ends,rail:rail.map(e=>e.id),contacts,optional,stems:contacts.map(t=>t.stem)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.edges.some(i=>q.edges.includes(i))||p.stems.some(i=>q.stems.includes(i)))))
}
module.exports={candidates}
function apply({relations:r},p){
	const heads=r.heads.filter(h=>h.stems.some(id=>p.stems.includes(id)))
	const prior=structuredClone(heads)
	for(const h of heads)h.duration=null
	r.detachedRuns??=[]
	r.detachedRuns.push(p)
	r.signals.push({kind:'grindă-ambiguă',source:'pen-island',stems:p.stems,heads:heads.map(h=>h.id),prior,hypothesis:true})
}
module.exports.apply=apply
