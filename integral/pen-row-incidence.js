'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const same=(v,p)=>g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const valid=m=>m.runs.length&&pixels(m).every(ink)&&!r.symbols.some(t=>t.masses?.includes(m.id))
	const masses=h=>g.masses.filter(m=>m.x===h.x&&m.y===h.y)
	for(const s of r.stems){
		if(s.heads.length!==2||s.beams.length||s.beamCount||s.alternatives?.length||!s.headPoint||!s.freePoint)continue
		const hs=s.heads.map(i=>r.heads.find(q=>q.id===i))
		if(hs.some(h=>!h||only(h.stems)!==s.id||h.staff!==s.staff||!only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id))))continue
		if(r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i))))continue
		if(Object.entries(r.links).some(([k,arr])=>k!=='headStem'&&Array.isArray(arr)&&arr.some(t=>
			s.heads.includes(t.head)||s.heads.includes(t.headId)||t.stem===s.id||t.stemId===s.id)))continue
		const st=r.staves.find(t=>t.id===s.staff)
		const point=only(g.nodes.filter(t=>same(t.id,s.headPoint)))
		if(!st||!point)continue
		const v=point.id,shaft=e=>edges.get(e.id).some(k=>s.lineIds.includes(k))
		const rows=e=>st.rows.filter(q=>edges.get(e.id).some(k=>q.lineIds.includes(k)))
		for(const h of hs){
			const keep=hs.find(t=>t!==h),m=only(masses(keep))
			if(!m||!valid(m)||m.nodes.includes(v))continue
			const internal=[...new Set(m.nodes.flatMap(j=>at.get(j)||[]).filter(e=>e.a!==e.b&&m.nodes.includes(e.a)&&m.nodes.includes(e.b)&&
				!shaft(e)&&!rows(e).length&&[e.a,e.b].every(i=>at.get(i).length===1)))]
			if(!internal.length)continue
			const ns=masses(h),n=only(ns)
			if(ns.length&&(!n||!valid(n)||!n.nodes.includes(v)||n.nodes.some(j=>m.nodes.includes(j))))continue
			const es=[...new Set((n?n.nodes:[v]).flatMap(j=>at.get(j)||[]))]
			if(!es.every(e=>rows(e).length||shaft(e)))continue
			const rails=es.filter(e=>shaft(e)&&e.a!==e.b)
			let anchor,form
			if(n){
				// A single incoming stem port and a separate through-row pair.
				const rowPair=only(n.through.filter(pair=>st.rows.some(q=>pair.every(i=>rows(g.edges[i]).includes(q)))))
				if(!rowPair||!only(rails)||!at.get(v).includes(rails[0])||es.some(e=>e!==rails[0]&&!rowPair.includes(e.id)))continue
				anchor=only(m.nodes.filter(j=>same(j,s.freePoint)))
				if(anchor===undefined)continue
				form='end'
			}else{
				const loop=only(es.filter(e=>e.a===e.b&&shaft(e)&&rows(e).length))
				if(!loop||rails.length!==2||!point.through.some(pair=>rails.every(e=>pair.includes(e.id))))continue
				const sides=es.filter(e=>e!==loop&&!rails.includes(e))
				if(sides.length!==2||!rows(loop).some(q=>sides.every(e=>rows(e).includes(q))))continue
				anchor=only(rails.map(e=>other(e,v)).filter(i=>m.nodes.includes(i)))
				if(anchor===undefined)continue
				form='loop'
			}
			// Follow the same carrier through each crossing to the opposite port.
			const path=[],seen=new Set()
			let j=form==='loop'?anchor:v
			while(!same(j,s.freePoint)&&!seen.has(j)){
				seen.add(j)
				const edge=only(at.get(j).filter(e=>shaft(e)&&e.a!==e.b&&!path.includes(e)&&
					(path.length?g.nodes[j].through.some(pair=>pair.includes(e.id)&&pair.includes(path.at(-1).id)):form==='end'||other(e,j)===v)))
				if(!edge)break
				path.push(edge)
				j=other(edge,j)
			}
			if(!same(j,s.freePoint)||!path.length||!supported(path,g.nodes,im))continue
			const proof=[...new Set([...es,...internal,...path])]
			if(proof.some(e=>!supported([e],g.nodes,im)||r.symbols.some(t=>t.edges?.includes(e.id))))continue
			out.push({form,stem:s.id,head:h.id,keep:keep.id,staff:s.staff,anchor,point:v,mass:m.id,shared:n?.id??null,
				edges:proof.map(e=>e.id),path:path.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.keep===q.head)))
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),link=r.links.headStem.find(t=>t.stemId===p.stem&&t.headId===p.keep)
	const prior=structuredClone({stem:s,link})
	prior.removed=retire(r,{heads:[p.head],stems:[]})
	const source='pen-row-incidence'
	if(p.form==='end'){
		s.freePoint=s.headPoint
		s.dir=s.dir==='sus'?'jos':s.dir==='jos'?'sus':null
		link.end=link.end==='sus'?'jos':link.end==='jos'?'sus':null
	}
	s.headPoint=xy(res.graph.nodes[p.anchor])
	s.heads=[p.keep]
	Object.assign(s,{source,hypothesis:true})
	Object.assign(link,{source,hypothesis:true})
	r.signals.push({source,kind:'atribuire-ambiguă',staff:p.staff,heads:[p.keep],stems:[p.stem],proof:p,prior,
		readings:['intersecție','acord'],hypothesis:true})
}
module.exports={candidates,apply}
