'use strict'
// A gap is an ordered region, not an assignment to either staff.
function lanes(r,staffIds,stemIds){
	const staves=r.staves.filter(s=>staffIds.includes(s.id))
	if(staves.length!==2||r.staves.indexOf(staves[1])!==r.staves.indexOf(staves[0])+1)return
	const [upper,lower]=staves,groups=[[],[],[]]
	const dot=([a,b],x,y)=>a*x+b*y
	const side=(row,x,y)=>dot(r.frame.n,x,y)-row.a-row.b*dot(r.frame.d,x,y)
	const below=(x,y)=>side(upper.rows.at(-1),x,y)>0
	const above=(x,y)=>side(lower.rows[0],x,y)<0
	const gap=h=>below(h.x,h.y)&&above(h.x,h.y)
	for(const id of stemIds){
		const s=r.stems.find(t=>t.id===id)
		if(!s?.heads.length||!staffIds.includes(s.staff))return
		const hs=s.heads.map(i=>r.heads.find(h=>h.id===i))
		if(!hs.every(h=>h&&h.stems.includes(id)))return
		if(hs.every(gap)&&below(s.x1,s.y1)&&below(s.x2,s.y2))groups[1].push(id)
		else groups[s.staff===upper.id?0:2].push(id)
	}
	if(groups.some(a=>!a.length))return
	const index=id=>groups.findIndex(a=>a.includes(id))
	for(const b of r.beams){
		const owners=new Set(b.stems.map(index))
		if(owners.size>1)return
	}
	return {staves:[upper.id,lower.id],groups}
}
module.exports={lanes}
