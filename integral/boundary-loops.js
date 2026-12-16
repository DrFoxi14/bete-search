'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// Peel the trees from a face boundary. A simple circuit may also be
// represented by a self-loop, which contributes two incidences.
function circuit(es){
	let core=es
	while(core.length){
		const degree=new Map()
		for(const v of core.flatMap(ends))degree.set(v,(degree.get(v)||0)+1)
		const next=core.filter(e=>ends(e).every(v=>degree.get(v)>1))
		if(next.length===core.length){
			if([...degree.values()].some(d=>d!==2))return
			const seen=new Set([core[0].a])
			for(const v of seen)for(const e of core)if(ends(e).includes(v))seen.add(e.a).add(e.b)
			if(seen.size===degree.size)return core
			return
		}
		core=next
	}
}
// Floating-point forward error of the original sum and division.
// This only verifies provenance, never spatial proximity.
function matches(pts,k,value){
	const n=pts.length
	const bound=(n+1)*Number.EPSILON/(1-(n+1)*Number.EPSILON)
	const values=pts.map(p=>p[k]).sort((a,b)=>a-b)
	const sum=values.reduce((a,x)=>a+x,0)
	const norm=values.reduce((a,x)=>a+Math.abs(x),0)
	return Math.abs(sum/n-value)<=2*bound*norm/n
}
function hooks(ctx,im){
	const {g,r,rows}=ctx,{byId,valid,incident}=evidence(ctx,im)
	const out=[]
	for(const b of r.barlines){
		const p=b.proof
		if(!b.hypothesis||p?.shafts?.length!==1||p.claims.length||!['shaft-route','row-branches'].includes(p.mode))continue
		const s=r.stems.find(t=>t.id===p.shafts[0])
		if(!s||s.heads.length!==1||s.beams.length||s.beamCount||s.lineIds.length!==1||s.lineId!==p.line)continue
		if(r.beamGroups.some(a=>a.includes(s.id))||r.links.beamStem.some(t=>t.stemId===s.id))continue
		const h=r.heads.find(t=>t.id===s.heads[0])
		if(!h?.hollow||!h.hypothesis||h.duration!=null||h.stems.length!==1||h.stems[0]!==s.id)continue
		const links=r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id)
		if(links.length!==1||links[0].stemId!==s.id||links[0].headId!==h.id)continue
		const route=p.edges.map(i=>byId.get(i)),sites=new Set(route.flatMap(ends))
		const path=chain(route)
		if(!path||!valid(route)||route.some(e=>!e.lineIds.includes(p.line)))continue
		const marks=p.marks.map(m=>m.row||m)
		const order=b.staves.flatMap(i=>r.staves.find(t=>t.id===i).rows.map((_,j)=>i+'/'+j))
		if(order.join()!==marks.join())continue
		const traverses=vs=>{
			let i=0
			for(const v of vs)if(i<marks.length&&incident[v].some(e=>e.lineIds.some(k=>rows.get(k)===marks[i])))i++
			return i===marks.length
		}
		if(traverses(path)===traverses([...path].reverse()))continue
		for(const f of g.faces){
			if(f.boundary.masses.length)continue
			const edges=f.boundary.edges.map(i=>byId.get(i))
			if(!edges.some(e=>ends(e).some(v=>sites.has(v))))continue
			const loop=circuit(edges)
			if(!loop||loop.some(e=>route.includes(e)))continue
			const joints=unique(loop.flatMap(ends).filter(v=>sites.has(v)))
			if(joints.length!==1)continue
			const [joint]=joints,arms=loop.filter(e=>ends(e).includes(joint))
			const names=unique(arms.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
			if(names.length!==1||!marks.includes(names[0])||!arms.every(e=>e.lineIds.includes(p.line)&&e.lineIds.some(i=>rows.get(i)===names[0])))continue
			if(!valid(loop)||r.symbols.some(t=>t.edges?.some(i=>f.boundary.edges.includes(i))))continue
			// Match provenance by reproducing the stored primitive centroid.
			// Canonical order keeps reversal of a graph edge immaterial.
			const pts=loop.flatMap(e=>e.points)
			if(!matches(pts,0,h.x)||!matches(pts,1,h.y))continue
			const cycle=ids(loop)
			const same=out.find(t=>t.bar===b.id&&t.cycle.join()===cycle.join())
			if(same)same.faces.push(f.id)
			else out.push({bar:b.id,head:h.id,stem:s.id,faces:[f.id],joint,row:names[0],cycle,route:ids(route)})
		}
	}
	for(const t of out)t.faces.sort((a,b)=>a-b)
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.faces.some(i=>q.faces.includes(i))))).sort((a,b)=>a.bar-b.bar)
}
module.exports={hooks,circuit}
