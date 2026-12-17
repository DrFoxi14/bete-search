'use strict'
const {cycle}=require('./accidental-cycle')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
function candidates({relations:r,res},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of ends(e))at[v].push(e)
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const xy=p=>[p.x,p.y]
	for(const f of g.faces){
		const es=f.boundary.edges.map(i=>g.edges[i])
		if(new Set(es.flatMap(ends).filter(i=>at[i].length>=3)).size<4)continue
		const c=cycle(es)
		if(!c||c.rim.length!==4||c.rim.some(e=>used.has(e.id)))continue
		const sites=[...new Set(c.rim.flatMap(ends))]
		if(sites.length!==4)continue
		const arms=v=>at[v].filter(e=>!c.rim.includes(e))
		const free=v=>arms(v).filter(e=>at[other(e,v)].length===1)
		const fork=v=>arms(v).length===2&&free(v).length===2
		if(!c.rim.some(e=>fork(e.a)&&fork(e.b)))continue
		if(sites.some(v=>!arms(v).length||arms(v).length>2||arms(v).some(e=>sites.includes(other(e,v)))))continue
		const branches=sites.flatMap(arms)
		if(branches.some(e=>used.has(e.id)))continue
		const body=c.rim.concat(branches)
		if(!body.every(e=>continuous([e],g.nodes,im)||continuous([sampled(e)],g.nodes,im)))continue
		const pts=c.rim.flatMap(e=>e.points),us=pts.map(U),lo=Math.min(...us),hi=Math.max(...us)
		for(const staff of r.staves){
			if(staff.rows.length<2)continue
			const hs=r.heads.filter(h=>h.staff===staff.id).sort((a,b)=>U(xy(a))-U(xy(b)))
			const first=hs.find(h=>U(xy(h))>=lo)
			if(!first||U(xy(first))<=hi||first.stems.length!==1)continue
			const stem=r.stems.find(s=>s.id===first.stems[0]&&s.staff===staff.id)
			if(!stem||!stem.heads.includes(first.id))continue
			const chord=hs.filter(h=>stem.heads.includes(h.id))
			if(chord.length!==stem.heads.length||chord.some(h=>h.stems.length!==1||U(xy(h))<=hi))continue
			const end=U(xy(chord.at(-1)))
			if(hs.some(h=>!chord.includes(h)&&lo<=U(xy(h))&&U(xy(h))<=end))continue
			if(r.barlines.some(b=>b.staves.includes(staff.id)&&lo<=b.U&&b.U<=end))continue
			const inside=chord.filter(h=>{
				const j=staff.rows.findIndex(q=>q.a+q.b*U(xy(h))>=V(xy(h)))
				const k=j<0?staff.rows.length-1:Math.max(1,j)
				const a=staff.rows[k-1],b=staff.rows[k]
				const offset=p=>V(p)-a.a-a.b*U(p)
				const space=p=>b.a-a.a+(b.b-a.b)*U(p)
				const signs=pts.map(p=>offset(p)*space(xy(h))-offset(xy(h))*space(p))
				return Math.min(...signs)<0&&Math.max(...signs)>0
			})
			if(inside.length!==1||r.links.accidentalHead.some(t=>t.head===inside[0].id))continue
			out.push({face:f.id,head:inside[0].id,stem:stem.id,staff:staff.id,rim:c.rim.map(e=>e.id),edges:body.map(e=>e.id)})
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(t.head===q.head||t.edges.some(i=>q.edges.includes(i)))))
}
module.exports={candidates}
