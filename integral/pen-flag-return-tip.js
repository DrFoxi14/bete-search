'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined

// Each route is read from the proposed head towards its free end.
// Repeated contacts with a row form one group, independent of sampling.
function suffix(a,b){
	if(!b.length||a.length<=b.length)return false
	if(![1,-1].some(d=>a.every((v,i)=>!i||d*(v-a[i-1])>0)))return false
	return b.every((v,i)=>v===a[a.length-b.length+i])
}
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[],sites=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		sites.set(key,sites.has(key)?undefined:n.id)
	}
	const lines=new Map()
	for(const e of g.edges)for(const id of edges.get(e.id)){
		if(!lines.has(id))lines.set(id,[])
		lines.get(id).push(e)
	}
	const paths=[]
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const h=r.heads.find(q=>q.id===s.heads[0]),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!h||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const l=only(r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id))
		if(l?.headId!==h.id||l.stemId!==s.id)continue
		if(r.beams.some(q=>q.stems.includes(s.id))||r.beamGroups.some(a=>a.includes(s.id)))continue
		if(r.detachedRuns?.some(t=>t.stems.includes(s.id))||r.openBeamContacts?.some(t=>t.contacts.some(c=>c.stem===s.id)))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(signals.some(t=>t.items?.length||t.stems?.some(i=>i!==s.id)||t.heads?.some(i=>i!==h.id)))continue
		const base=sites.get(s.headPoint.join()),tip=sites.get(s.freePoint.join())
		if(base===undefined||tip===undefined||base===tip)continue
		const path=span([...new Set(s.lineIds.flatMap(i=>lines.get(i)||[]))],[base,tip])
		if(!path)continue
		const es=path.route.map(t=>only(t.edges)),vs=path.vertices
		if(es.includes(undefined))continue
		if(vs[0]!==base){
			vs.reverse()
			es.reverse()
		}
		const rows=[]
		for(const v of vs){
			const arms=at.get(v).filter(e=>!es.includes(e))
			const hits=staff.rows.flatMap((row,i)=>arms.some(e=>edges.get(e.id).some(k=>row.lineIds.includes(k)))?[i]:[])
			if(hits.length>1){
				rows.length=0
				break
			}
			if(hits.length&&rows.at(-1)!==hits[0])rows.push(hits[0])
		}
		if(rows.length)paths.push({s,h,tip,base,rows,sites:vs,edges:es.map(e=>e.id)})
	}
	for(const shaft of paths)for(const arm of paths){
		if(shaft.s.staff!==arm.s.staff||!suffix(shaft.rows,arm.rows))continue
		if(shaft.s.lineIds.some(i=>arm.s.lineIds.includes(i)))continue
		const shared=arm.sites.filter(i=>shaft.sites.includes(i))
		const m=only(g.masses.filter(m=>m.nodes.includes(shaft.tip)&&m.nodes.includes(arm.tip)))
		let join
		if(!shared.length&&m){
			if(m.nodes.includes(shaft.base)||m.nodes.includes(arm.base)||!m.runs.length)continue
			if(!m.runs.every(([y,a,b])=>{
				for(let x=a;x<=b;x++)if(!im.v[y*im.width+x])return false
				return true
			}))continue
			join={mass:m.id}
		}else if(only(shared)===shaft.tip&&arm.sites.slice(1,-1).includes(shaft.tip)){
			const j=arm.sites.indexOf(shaft.tip)
			if(!g.nodes[shaft.tip].through.some(pair=>pair.includes(arm.edges[j-1])&&pair.includes(arm.edges[j])))continue
			join={site:shaft.tip}
		}else continue
		const other=arm.s.id,inner=arm.h.id
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(q=>q.headId===inner||q.stemId===other)))continue
		if([...r.symbols,...r.unexplained].some(q=>q.edges?.some(i=>arm.edges.includes(i))))continue
		if(![shaft,arm].every(t=>supported(t.edges.map(i=>g.edges[i]),g.nodes,im)))continue
		const proof=({edges,sites,rows})=>({edges,sites,rows})
		out.push({stem:shaft.s.id,head:shaft.h.id,other,inner,peers:[],staff:shaft.s.staff,...join,
			shaft:proof(shaft),arm:proof(arm)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&[p.stem,p.other].some(i=>i===q.stem||i===q.other)))
}
function apply(input,p){
	require('./pen-flag-joint').apply(input,p,'pen-flag-return-tip')
}
module.exports={candidates,apply}
