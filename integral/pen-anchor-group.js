'use strict'
const {index}=require('./cross-index')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {gap}=require('./pen-bridge')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const point=n=>[n.x,n.y]
function groups(input,p,im){
	const {g,r,free}=index(input),{edges,at}=primitives(input.res)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const start=r.stems.find(s=>s.id===p.stem),tip=point(g.nodes[p.tip])
	const bridge=only(r.signals.filter(t=>t.kind==='punte-deschisă'&&t.near?.includes(p.stem)))
	if(!bridge||start.beams.length||!bridge.stems.length)return
	const ss=bridge.stems.map(i=>r.stems.find(s=>s.id===i))
	if(!ss.every(s=>s?.freePoint&&s.staff===start.staff&&!s.beams.length&&s.heads.length))return
	const sign=Math.sign(U(ss[0].freePoint)-U(tip))
	const pos=q=>sign*(U(q)-U(tip))
	ss.sort((a,b)=>pos(a.freePoint)-pos(b.freePoint))
	if(ss.some((s,i)=>pos(s.freePoint)<=(i?pos(ss[i-1].freePoint):0)))return
	const target=only(g.nodes.filter(n=>point(n).join()===ss.at(-1).freePoint.join()))
	if(!target)return
	const owners=e=>edges.get(e.id).filter(k=>free(k)&&!r.symbols.some(o=>o.lineIds?.includes(k)))
	const walk=[],seen=new Set([p.tip])
	let v=p.tip,last
	while(v!==target.id){
		const e=only(at.get(v).filter(t=>!p.edges.includes(t.id)&&!seen.has(other(t,v))&&owners(t).length&&
			(!last||owners(t).some(k=>owners(last).includes(k)))))
		if(!e)return
		walk.push(e)
		v=other(e,v)
		seen.add(v)
		last=e
	}
	if(!supported(walk,g.nodes,im))return
	const lines=[...new Set(walk.flatMap(owners))]
	const before=other(g.edges[p.edges.at(-1)],p.tip)
	const branch=only(at.get(before).filter(e=>!p.edges.includes(e.id)&&g.nodes[other(e,before)].degree===1&&
		owners(e).length===1&&!lines.includes(owners(e)[0])))
	if(!branch||!supported([branch],g.nodes,im))return
	const end=point(g.nodes[other(branch,before)])
	if(pos(end)<=0||pos(end)>=pos(ss[0].freePoint))return
	const N=([x,y])=>y*r.frame.d[0]-x*r.frame.d[1]
	const shaft=g.edges.filter(e=>edges.get(e.id).some(k=>ss[0].lineIds.includes(k)))
	const branchContact=only(interruptions(shaft,end,N,im))
	if(!branchContact)return
	const contacts=[]
	for(const s of ss.slice(0,-1)){
		const cuts=interruptions(walk,s.freePoint,U,im)
		if(cuts.length!==1)return
		contacts.push({stem:s.id,...cuts[0]})
	}
	return {stems:[p.stem,...ss.map(s=>s.id)],lines,edges:walk.map(e=>e.id),contacts,
		tips:[tip,ss.at(-1).freePoint],branch:{contact:branchContact,edge:branch.id,line:owners(branch)[0],end,origin:point(g.nodes[before])}}
}
module.exports={groups}
function interruptions(path,q,project,im){
	if(path.some(e=>e.points.some(a=>gap(q,a,im)===null)))return []
	const cuts=[]
	for(const e of path)for(let j=1;j<e.points.length;j++){
		const a=e.points[j-1],b=e.points[j],u=project(q)
		if((project(a)>u)===(project(b)>u))continue
		const t=(u-project(a))/(project(b)-project(a)),hit=a.map((x,k)=>x+t*(b[k]-x))
		const hole=gap(q,hit,im)
		if(hole)cuts.push({hit,hole})
	}
	return cuts
}
function projectGroup(r,p){
	const {stems,lines,edges,branch}=p
	const prior=structuredClone({stems:r.stems.filter(s=>stems.includes(s.id)),
		heads:r.heads.filter(h=>h.stems.some(i=>stems.includes(i)))})
	const add=(members,ids,path,tips,detached)=>{
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const [[x1,y1],[x2,y2]]=tips
		r.beams.push({id,lineId:ids[0],lineIds:ids,edges:path,x1,y1,x2,y2,stems:members,open:true,hypothesis:true})
		for(const i of members){
			const s=r.stems.find(s=>s.id===i)
			s.hypothesis=true
			s.alternatives=[...(s.alternatives||[]),{source:'punte-deschisă',beamCount:s.beamCount}]
			s.beams.push(id)
			s.beamCount=s.beams.length
			r.links.beamStem.push({stemId:i,beamId:id,hypothesis:true,contact:detached.includes(i)?'detached':'joint'})
		}
	}
	add(stems,lines,edges,p.tips,p.contacts.map(t=>t.stem))
	add(stems.slice(0,2),[branch.line],[branch.edge],[branch.origin,branch.end],[stems[1]])
	r.beamGroups.push(stems)
	for(const h of r.heads.filter(h=>prior.heads.some(t=>t.id===h.id))){
		if(h.hollow===true&&!h.alternatives?.some(a=>a.fill!=null)){
			h.alternatives=[...(h.alternatives||[]),{fill:'unresolved',source:'beam-conflict'}]
		}
		h.hypothesis=true
		h.duration=null
	}
	r.signals.push({kind:'grindă-ambiguă',source:'pen-bridge',stems,proof:p,prior,hypothesis:true,
		note:'Traseu comun și ramură secundară. Contactele întrerupte sunt ipoteze. Duratele rămân deschise.'})
}
module.exports.projectGroup=projectGroup
