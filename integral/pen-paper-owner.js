'use strict'
const {pixels}=require('./gap-mass')
const xy=n=>[n.x,n.y]
// A paper component is enclosed only if every exposed side borders ink.
function enclosed(paper,im){
	const w=im.width,set=new Set(paper.map(([x,y])=>x+y*w))
	const seen=new Set([set.values().next().value])
	for(const k of seen){
		if(k%w===0||k%w===w-1||k<w||k>=im.v.length-w||im.v[k])return false
		for(const j of [k-1,k+1,k-w,k+w]){
			if(set.has(j))seen.add(j)
			else if(!im.v[j])return false
		}
	}
	return set.size===seen.size
}
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const st of r.staves){
		const staff=st.id
		const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>U(xy(a))-U(xy(b)))
		for(const s of r.symbols){
			if(s.staff!==staff||!['becar-sau-diez','diez','becar'].includes(s.kind)||r.links.accidentalHead.some(t=>t.symbol===s.id))continue
			if(r.keyFragments?.some(f=>f.members.some(t=>t.symbol===s.id)))continue
			const pts=[...s.edges.flatMap(i=>g.edges[i].points),...(s.masses||[]).flatMap(i=>pixels(g.masses[i]))]
			if(!pts.length||!pts.every(ink))continue
			const us=pts.map(U),vs=pts.map(V),left=Math.min(...us),right=Math.max(...us),top=Math.min(...vs),bottom=Math.max(...vs)
			const prior=hs.filter(h=>U(xy(h))<left).at(-1),first=hs.find(h=>U(xy(h))>=left)
			if(!prior||!first||U(xy(first))<=right||first.stems.length!==1)continue
			const stem=r.stems.find(t=>t.id===first.stems[0]&&t.staff===staff)
			if(!stem||!stem.heads.includes(first.id))continue
			const chord=hs.filter(h=>stem.heads.includes(h.id))
			if(chord.length!==stem.heads.length||chord.some(h=>h.stems.length!==1||h.stems[0]!==stem.id||U(xy(h))<=right))continue
			const hi=U(xy(chord.at(-1)))
			if(hs.some(h=>!chord.includes(h)&&U(xy(h))>=left&&U(xy(h))<=hi))continue
			if(r.barlines.some(b=>b.staves.includes(staff)&&(Number.isFinite(b.U)?[b.U]:[U([b.x1,b.y1]),U([b.x2,b.y2])]).some(u=>left<=u&&u<=hi)))continue
			const cells=[]
			for(const f of g.faces){
				if(!f.boundary.edges.some(i=>s.edges.includes(i)))continue
				const paper=pixels(f)
				if(!paper.length||!paper.every(p=>left<U(p)&&U(p)<right&&top<V(p)&&V(p)<bottom)||!enclosed(paper,im))continue
				cells.push({f,paper})
			}
			const inside=chord.filter(h=>{
				const j=st.rows.findIndex(q=>q.a+q.b*U(xy(h))>=V(xy(h)))
				const k=j<0?st.rows.length-1:Math.max(1,j)
				const a=st.rows[k-1],b=st.rows[k]
				const offset=p=>V(p)-a.a-a.b*U(p)
				const space=p=>b.a-a.a+(b.b-a.b)*U(p)
				return cells.some(({paper})=>{
					const sides=paper.map(p=>offset(p)*space(xy(h))-offset(xy(h))*space(p))
					return Math.min(...sides)<0&&Math.max(...sides)>0
				})
			})
			if(inside.length!==1||r.links.accidentalHead.some(t=>t.head===inside[0].id))continue
			out.push({symbol:s.id,head:inside[0].id,staff,stem:stem.id,prior:prior.id,faces:cells.map(t=>t.f.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.symbol===q.symbol)))
}
module.exports={candidates}
