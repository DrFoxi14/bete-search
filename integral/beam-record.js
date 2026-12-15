'use strict'
function beam(raw,id,line,stems){
	const {seg,thickness}=raw.get(line)
	return {id,lineId:line,lineIds:[line],stems:[...stems],hypothesis:true,...seg,thickness}
}
function release({r,g,edges,rows},changes){
	const live=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const known=new Set(r.unexplained.flatMap(u=>u.edges||[]))
	let id=Math.max(-1,...r.unexplained.map(u=>u.id),...g.edges.map(e=>e.id),...r.beams.flatMap(b=>b.strokes||[]))
	for(const c of changes){
		c.released=[]
		for(const line of c.previous.lineIds){
			if(live.has(line)||rows.has(line))continue
			const es=edges.get(line).filter(e=>!known.has(e.id)&&!e.lineIds.some(i=>live.has(i)||rows.has(i)))
			if(!es.length)continue
			const pts=es.flatMap(e=>e.points),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
			if(!pts.length)continue
			const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
			const u={id:++id,kind:'trăsătură',lineIds:[line],edges:es.map(e=>e.id),box,staves:[],measures:[],
				touches:{heads:[],stems:[],beams:[],barlines:[],rows:[],strokes:[],masses:[]},stemContacts:[],priorBeam:c.beam}
			for(const e of es)known.add(e.id)
			r.unexplained.push(u)
			c.released.push(u.id)
		}
	}
}
module.exports={beam,release}
