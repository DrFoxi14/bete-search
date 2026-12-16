'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	for(const s of r.stems){
		if(s.beams.length||s.beamCount||!s.headPoint||!s.freePoint||!s.lineIds?.length)continue
		const h=r.heads.find(h=>h.id===only(s.heads)&&only(h.stems)===s.id)
		if(!h||r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id)))continue
		if(r.links.accidentalHead?.some(t=>t.head===h.id||t.headId===h.id))continue
		if(r.unexplained.some(t=>t.ledgerHeads?.includes(h.id)))continue
		const mass=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y&&!m.holes))
		if(!mass)continue
		const j=only(mass.nodes.filter(i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1]))
		if(j==null)continue
		const shaft=only(arms(j).filter(e=>on(e,s.lineIds)&&!leaf(other(e,j))&&!mass.nodes.includes(other(e,j))&&
			arms(other(e,j)).some(t=>t!==e&&on(t,s.lineIds)&&leaf(other(t,other(e,j))))))
		if(!shaft)continue
		const v=other(shaft,j),end=only(arms(v).filter(t=>t!==shaft&&on(t,s.lineIds)&&leaf(other(t,v))))
		if(!end||!g.nodes[v].through.some(pair=>pair.includes(shaft.id)&&pair.includes(end.id)))continue
		const outer=only(mass.nodes.flatMap(arms).filter(t=>on(t,s.lineIds)&&[t.a,t.b].some(leaf)))
		if(!outer)continue
		const st=r.staves.find(t=>t.id===s.staff)
		const onRow=(j,row)=>arms(j).some(e=>on(e,row.lineIds))
		const rows=st.rows
		const bottom=only(rows.filter(row=>onRow(v,row)))
		if(!bottom)continue
		const top=only(rows.filter((row,i)=>Math.abs(i-rows.indexOf(bottom))===1&&mass.nodes.some(j=>onRow(j,row))))
		if(!top)continue
		const pairs=mass.through.filter(p=>p.every(k=>arms(j).includes(g.edges[k])))
		const cross=only(pairs.map(p=>p.map(i=>g.edges[i])).filter(es=>es.some(e=>leaf(other(e,j)))&&es.some(e=>!leaf(other(e,j)))))
		if(!cross)continue
		const bar=cross.find(e=>!leaf(other(e,j))),w=other(bar,j)
		for(const a of arms(j).filter(e=>!cross.includes(e)&&e!==shaft)){
			const x=other(a,j)
			const b=only(arms(x).filter(e=>other(e,x)===w))
			if(!b||g.nodes[x].masses.length||g.nodes[w].masses.length)continue
			const up=only(arms(x).filter(e=>e!==a&&e!==b))
			const down=only(arms(w).filter(e=>e!==bar&&e!==b&&!leaf(other(e,w))))
			if(!up||!down)continue
			const u=other(up,x),d=other(down,w)
			if(!onRow(u,top)||U(g.nodes[u])>=U(h)||U(g.nodes[d])>=U(g.nodes[v]))continue
			const tip=only(arms(u).filter(q=>q!==up&&leaf(other(q,u))))
			const link=only(arms(d).filter(q=>q!==down&&onRow(other(q,d),bottom)))
			if(!tip||!link)continue
			const foot=only(arms(d).filter(t=>t!==down&&t!==link))
			if(!foot||!g.nodes[d].through.some(pair=>pair.includes(foot.id)&&pair.includes(down.id)))continue
			const proof=[outer,shaft,end,...cross,a,b,up,down,tip,link,foot]
			if(!proof.every(e=>supported([e],g.nodes,im)))continue
			if(r.symbols.some(t=>t.edges?.some(i=>proof.includes(g.edges[i]))))continue
			out.push({staff:s.staff,head:h.id,stem:s.id,mass:mass.id,edges:proof.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.stem===p.stem))
}
module.exports={candidates}
function apply({relations:r},p){
	const prior=require('./pen-competing').retire(r,{heads:[p.head],stems:[p.stem]})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),source='pen-cross-sign'
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>p.edges.includes(i))).map(t=>t.id)
	r.symbols.push({id,source,staff:p.staff,kind:'becar-sau-diez',hypothesis:true,edges:p.edges,masses:[p.mass],strokes})
	r.signals.push({source,staff:p.staff,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,prior,proof:p,hypothesis:true})
}
module.exports.apply=apply
