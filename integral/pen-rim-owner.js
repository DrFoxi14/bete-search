'use strict'
const {cycle}=require('./accidental-cycle')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im,patch){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	for(const st of r.staves){
		const staff=st.id
		const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>U(xy(a))-U(xy(b)))
		const signs=r.symbols.filter(s=>s.staff===staff&&['becar-sau-diez','diez','becar','bemol','alterație-nedeterminată'].includes(s.kind)).map(s=>{
			const es=s.edges.map(i=>g.edges[i])
			const us=[...es.flatMap(e=>e.points),...(s.masses||[]).flatMap(i=>pixels(g.masses[i]))].map(U)
			return {s,es,left:Math.min(...us),right:Math.max(...us)}
		})
		for(const mark of signs){
			const {s,es,left,right}=mark
			if(!['becar-sau-diez','diez','becar'].includes(s.kind)||r.links.accidentalHead.some(t=>t.symbol===s.id))continue
			if(r.keyFragments?.some(f=>f.members.some(t=>t.symbol===s.id)))continue
			const c=patch?patch(g,es,im):cycle(es)
			if(!c||(!patch&&!supported(es,g.nodes,im)))continue
			const rim=new Set(c.rim.flatMap(e=>[e.a,e.b]))
			if(!patch&&rim.size!==c.rim.length)continue
			const prior=hs.filter(h=>U(xy(h))<left).at(-1),first=hs.find(h=>U(xy(h))>=left)
			if(!prior||!first||U(xy(first))<=right||first.stems.length!==1||!prior.stems.length)continue
			const stem=r.stems.find(t=>t.id===first.stems[0]&&t.staff===staff)
			if(!stem||!stem.heads.includes(first.id))continue
			const chord=hs.filter(h=>stem.heads.includes(h.id))
			if(chord.length!==stem.heads.length||chord.some(h=>h.stems.length!==1||U(xy(h))<=right))continue
			const lo=U(xy(prior)),hi=U(xy(chord.at(-1)))
			if(hs.some(h=>!chord.includes(h)&&U(xy(h))>lo&&U(xy(h))<=hi))continue
			if(r.barlines.some(b=>b.staves.includes(staff)&&left<=b.U&&b.U<=hi))continue
			if(signs.some(q=>q!==mark&&q.right>lo&&q.left<hi))continue
			// Compare order in the staff frame, interpolating between the
			// same two rows at each point of the closed cell.
			const inside=chord.filter(h=>{
				const j=st.rows.findIndex(q=>q.a+q.b*U(xy(h))>=V(xy(h)))
				const k=j<0?st.rows.length-1:Math.max(1,j)
				const a=st.rows[k-1],b=st.rows[k]
				const offset=p=>V(p)-a.a-a.b*U(p)
				const space=p=>b.a-a.a+(b.b-a.b)*U(p)
				const sides=c.rim.flatMap(e=>e.points.map(p=>offset(p)*space(xy(h))-offset(xy(h))*space(p)))
				return Math.min(...sides)<0&&Math.max(...sides)>0
			})
			if(inside.length!==1||r.links.accidentalHead.some(t=>t.head===inside[0].id||t.headId===inside[0].id))continue
			out.push({symbol:s.id,head:inside[0].id,staff,stem:stem.id,prior:prior.id,rim:c.rim.map(e=>e.id),...(patch?{masses:c.masses}:{})})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.symbol===q.symbol)))
}
function apply({relations:r},p){
	r.links.accidentalHead.push({head:p.head,symbol:p.symbol,staff:p.staff,contact:'rim',source:p.masses?'pen-rim-patch':'pen-rim-owner',hypothesis:true,proof:p})
}
module.exports={candidates,apply}
