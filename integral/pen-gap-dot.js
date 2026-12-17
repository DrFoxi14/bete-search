'use strict'
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(row,p)=>row.a+row.b*U(p)
	const claimed=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id)))
	for(const t of r.symbols)for(const id of t.masses||[])claimed.add(id)
	for(const t of r.signals){
		if(t.kind!=='portativ-ambiguu'||t.staves?.length!==2||!t.incidence?.rows.length)continue
		const h=r.heads.find(h=>h.id===only(t.heads)),s=r.stems.find(s=>s.id===only(t.stems))
		if(!h||!s||only(h.stems)!==s.id||only(s.heads)!==h.id||s.staff!==h.staff||!t.staves.includes(h.staff))continue
		if(!t.incidence.rows.every(([id])=>id===h.staff)||r.signals.some(q=>q.dots&&q.heads?.includes(h.id)))continue
		const staves=r.staves.filter(st=>st.U0<U(h)&&U(h)<st.U1).sort((a,b)=>at(a.rows[0],h)-at(b.rows[0],h))
		const pair=staves.filter(st=>t.staves.includes(st.id))
		if(pair.length!==2||staves.indexOf(pair[1])!==staves.indexOf(pair[0])+1)continue
		const inside=p=>pair.every(st=>st.U0<U(p)&&U(p)<st.U1)&&at(pair[0].rows.at(-1),p)<V(p)&&V(p)<at(pair[1].rows[0],p)
		if(!inside(h))continue
		const body=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		if(!body)continue
		const right=Math.max(...pixels(body).map(([x,y])=>U({x,y})))
		for(const m of g.masses){
			if(claimed.has(m.id)||m.holes||m.nodes.length!==1||g.nodes[m.nodes[0]].degree||!inside(m)||U(m)<=right)continue
			if(r.heads.some(q=>q.staff===h.staff&&U(h)<U(q)&&U(q)<=U(m)))continue
			if(r.barlines.some(b=>b.staves.includes(h.staff)&&U(h)<b.U&&b.U<=U(m)))continue
			const pts=pixels(m)
			if(!pts.length||!pts.every(([x,y])=>im.v[y*im.width+x]&&inside({x,y})&&U({x,y})>right))continue
			out.push({head:h.id,stem:s.id,staff:h.staff,mass:m.id,body:body.id,staves:t.staves})
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(t.head===q.head||t.mass===q.mass)))
}
module.exports={candidates}
