'use strict'
// Join two fragments only through a common primitive and a common ink region.
module.exports=function join({relations:r,res},im){
	const masses=new Map(res.graph.masses.map(m=>[m.id,m]))
	const strokes=r.unexplained.filter(u=>u.class==='candidat-tijă')
	const result=[]
	for(const u of r.unexplained){
		const t=u.touches
		if(u.kind!=='masă'||t.stems.length!==1||t.heads.length||t.beams.length||t.barlines.length)continue
		const s=r.stems.find(s=>s.id===t.stems[0])
		if(!s||s.heads.length!==1||s.beams.length)continue
		const fragments=strokes.filter(v=>v.touches.masses.includes(u.id)&&v.lineIds.includes(s.lineId))
		if(fragments.length!==1)continue
		const m=masses.get(u.id)
		const on=({x,y})=>m.runs.some(([a,b,c])=>a===Math.round(y)&&b<=Math.round(x)&&Math.round(x)<=c)
		if(!on(m)||r.heads.some(on))continue
		const xy=[m.x,m.y].map(Math.round)
		if(!im.v[xy[1]*im.width+xy[0]])continue
		result.push({mass:m.id,id:s.id,xy,fragment:fragments[0].id})
	}
	return result
}
