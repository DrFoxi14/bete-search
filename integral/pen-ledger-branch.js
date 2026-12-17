'use strict'
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const {d,n}=r.frame
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const leaf=v=>at[v].length===1&&!g.nodes[v].masses.length
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const endpoint=(v,s)=>s.headPoint&&s.headPoint[0]===g.nodes[v].x&&s.headPoint[1]===g.nodes[v].y
	for(const j of g.nodes){
		const es=at[j.id]
		if(es.length!==3||j.through.length!==1||es.some(e=>reserved.has(e.id)||e.lineIds.some(i=>rows.has(i))))continue
		const arms=es.filter(e=>j.through[0].includes(e.id))
		if(arms.length!==2)continue
		const branch=es.find(e=>!arms.includes(e)),tip=other(branch,j.id)
		const ends=arms.map(e=>other(e,j.id)),[left,right]=ends.map(i=>U(g.nodes[i])).sort((a,b)=>a-b)
		const inside=p=>left<U(p)&&U(p)<right
		if(!inside(j)||!supported(es,g.nodes,im))continue
		const detached=leaf(tip)&&ends.every(leaf)&&!j.masses.length
		const mass=j.masses.length===1&&g.masses[j.masses[0]]
		if(!detached&&(!mass||!mass.nodes.includes(tip)||ends.filter(leaf).length!==1))continue
		const bridge=!detached&&g.nodes[ends.find(i=>!leaf(i))]
		const joint=bridge&&bridge.masses.length===1&&g.masses[bridge.masses[0]]
		if(!detached&&(!joint||joint===mass||at[bridge.id].length!==1))continue
		const pos=detached?g.nodes[tip]:mass
		if(!inside(pos))continue
		for(const s of r.stems){
			if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
			const h=r.heads.find(q=>q.id===s.heads[0])
			if(!h||h.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff||h.hollow!==false)continue
			const staff=r.staves.find(t=>t.id===s.staff)
			const side=Math.sign(V(pos)-V(j))
			if(!side||staff.rows.some(row=>side*(V(j)-row.a-row.b*U(j))<=0))continue
			if(!r.links.headStem.some(t=>t.stemId===s.id&&t.headId===h.id))continue
			if(detached&&(!s.beams.length||!inside(h)||!inside({x:s.headPoint[0],y:s.headPoint[1]})))continue
			if(!detached&&(h.x!==joint.x||h.y!==joint.y))continue
			const shaft=g.edges.filter(e=>e.lineIds.some(k=>s.lineIds.includes(k)))
			let anchor
			if(detached){
				const ends=[...new Set(shaft.flatMap(e=>[e.a,e.b]))].filter(i=>leaf(i)&&inside(g.nodes[i])&&
					side*(V(j)-V(g.nodes[i]))>0&&side*(V(g.nodes[i])-V(h))>0)
				if(ends.length!==1)continue
				anchor=ends[0]
			}else{
				anchor=joint.nodes.find(i=>endpoint(i,s))
				if(anchor===undefined||!shaft.some(e=>e.a===anchor||e.b===anchor))continue
			}
			const a=g.nodes[anchor]
			if(r.staves.some(t=>t.rows.some(row=>(V(a)-row.a-row.b*U(a))*(V(j)-row.a-row.b*U(j))<=0)))continue
			if(!supported(shaft.filter(e=>e.a===anchor||e.b===anchor),g.nodes,im))continue
			const head=detached?branch.points[Math.floor(branch.points.length/2)]:[pos.x,pos.y]
			out.push({head:h.id,stem:s.id,junction:j.id,anchor,detached,edges:es.map(e=>e.id),point:head})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.head===p.head||q.junction===p.junction)))
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head),[x,y]=p.point
	const prior=structuredClone(h)
	const source='pen-ledger-branch'
	// Keep the original reading in full. Do not copy pitch, duration or
	// shape measurements from the old location to the new point.
	for(const key of ['u','v','area','axis'])delete h[key]
	Object.assign(h,{x,y,size:[0,0],pos:null,duration:null,source,hypothesis:true})
	r.signals.push({source,kind:'poziție-ambiguă',heads:[p.head],stems:[p.stem],prior:{heads:[prior]},proof:p,hypothesis:true})
}
module.exports={candidates,apply}
