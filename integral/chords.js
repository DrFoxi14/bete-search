'use strict'
// Discover only visual hypotheses. No pitch, fill or duration follows from contact.
function cross(m,s,r,res,u){
	const incident=res.graph.edges.filter(e=>m.nodes.includes(e.a)!==m.nodes.includes(e.b))
	if(incident.length!==4||u.touches.rows.length!==1)return false
	const [staff,row]=u.touches.rows[0]
	const ids=r.staves.find(t=>t.id===staff)?.rows[row]?.lineIds||[]
	let solutions=0
	for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
		if(incident.every((e,k)=>e.lineIds.some(id=>(k===i||k===j?s.lineIds:ids).includes(id))))solutions++
	}
	return solutions===1
}
module.exports=function chords({relations:r,res},im){
	const masses=new Map(res.graph.masses.map(m=>[m.id,m]))
	const result=[]
	for(const s of r.stems){
		const available=r.unexplained.filter(u=>{
			const t=u.touches
			return u.kind==='masă'&&t.stems.length===1&&t.stems[0]===s.id&&
				!t.heads.length&&!t.beams.length&&!t.barlines.length
		})
		const anchors=available.filter(u=>{
			const rows=u.touches.rows.filter(([staff])=>staff===s.staff).map(([,row])=>row)
			return rows.some(i=>rows.includes(i+1))
		})
		for(const u of available){
			const m=masses.get(u.id)
			if(!m)continue
			if(!anchors.length&&(s.heads.length!==1||s.beams.length||!cross(m,s,r,res,u)))continue
			const x=Math.round(m.x),y=Math.round(m.y)
			if(!im.v[y*im.width+x]||!m.runs.some(([v,a,b])=>v===y&&a<=x&&x<=b))continue
			result.push({id:s.id,mass:u.id,mid:[x,y],anchors:anchors.map(t=>t.id)})
		}
	}
	return result
}
