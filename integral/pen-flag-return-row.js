'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
// A second putative head at a crossing is also a possible inner flag.
// Both staff rows and the shaft must continue independently.
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	const pair=(n,a,b)=>n.through.some(t=>t.includes(a.id)&&t.includes(b.id))
	const point=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	for(const s of r.stems){
		if(s.heads.length!==2||!s.headPoint||!s.freePoint||s.beams.length||s.beamCount||s.alternatives?.length)continue
		if(r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i))))continue
		const st=r.staves.find(t=>t.id===s.staff),root=point(s.headPoint),tip=point(s.freePoint)
		if(!st||!root||!tip||tip.masses.length||tip.degree!==3)continue
		const m=g.masses[only(root.masses)]
		if(!m||m.holes||!m.nodes.includes(root.id))continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id)&&only(h.stems)===s.id&&h.staff===s.staff&&h.hollow===false)
		const inner=only(hs.filter(h=>h.x===m.x&&h.y===m.y)),head=only(hs.filter(h=>h!==inner))
		if(!inner||!head||r.links.accidentalHead.some(q=>q.head===inner.id||q.headId===inner.id))continue
		const anchor=only(g.masses.filter(q=>q.x===head.x&&q.y===head.y))
		if(!anchor)continue
		const before=only(arms(root).filter(e=>on(e,s.lineIds)&&anchor.nodes.includes(other(root,e).id)))
		const shaft=only(arms(root).filter(e=>on(e,s.lineIds)&&other(root,e)===tip))
		if(!before||!shaft||!pair(m,before,shaft))continue
		const cross=only(m.through.filter(t=>!t.includes(shaft.id)&&!t.includes(before.id)))
		if(!cross||cross.length!==2)continue
		const row=e=>only(st.rows.filter(q=>e.lineIds.some(i=>q.lineIds.includes(i))))
		const first=row(g.edges[cross[0]])
		if(!first||row(g.edges[cross[1]])!==first)continue
		const back=arms(tip).filter(e=>e!==shaft)
		if(back.length!==2||!pair(tip,...back))continue
		const second=row(back[0])
		if(!second||row(back[1])!==second||Math.abs(st.rows.indexOf(first)-st.rows.indexOf(second))!==1)continue
		for(const id of cross){
			const e=g.edges[id],corner=only([g.nodes[e.a],g.nodes[e.b]].filter(n=>!m.nodes.includes(n.id)))
			if(!corner||corner.degree!==3||corner.masses.length)continue
			const exit=only(arms(corner).filter(q=>q!==e&&pair(corner,e,q)&&row(q)===first))
			const arc=only(arms(corner).filter(q=>q!==e&&q!==exit))
			if(!exit||!arc||on(arc,first.lineIds))continue
			const stroke=only(r.unexplained.filter(q=>q.kind==='trăsătură'&&only(q.edges)===arc.id))
			if(!stroke||stroke.class||used.has(stroke.id)||!stroke.staves.includes(st.id))continue
			const end=other(corner,arc)
			if(end.degree!==3||end.masses.length)continue
			const along=arms(end).filter(q=>q!==arc)
			if(along.length!==2||!pair(end,...along)||!along.every(q=>row(q)===second))continue
			for(const start of along){
				let edge=start,n=end
				const path=[]
				while(edge&&!path.includes(edge)&&row(edge)===second){
					path.push(edge)
					n=other(n,edge)
					if(n===tip||n.degree!==2||n.masses.length)break
					edge=only(arms(n).filter(q=>q!==edge))
				}
				if(n!==tip)continue
				const proof=[before,shaft,e,arc,...path]
				if(!supported(proof,g.nodes,im)||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
				if(r.symbols.some(q=>q.edges?.some(i=>proof.some(t=>t.id===i))))continue
				out.push({stem:s.id,head:head.id,inner:inner.id,mass:m.id,stroke:stroke.id,arc:arc.id,edges:proof.map(q=>q.id)})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply({relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),h=r.heads.find(t=>t.id===p.head)
	const source='pen-flag-return-row'
	const prior={stem:structuredClone(s),inner:r.heads.find(t=>t.id===p.inner),
		links:r.links.headStem.filter(t=>t.headId===p.inner),duration:h.duration}
	if(!prior.inner||prior.links.length!==1||prior.links[0].stemId!==s.id)throw Error('Missing competing chord')
	r.links.headStem=r.links.headStem.filter(t=>t.headId!==p.inner)
	r.heads=r.heads.filter(t=>t.id!==p.inner)
	s.heads=[h.id]
	h.duration=null
	r.signals.push({source,kind:'steag-ambiguu',heads:[h.id],stems:[s.id],flags:1,
		items:[{kind:'trăsătură',id:p.stroke}],proof:p,prior,hypothesis:true,
		readings:['acord','steag exterior','steag exterior și masă interioară']})
}
module.exports.apply=apply
