'use strict'
module.exports=function orphans({relations:r,res},im){
	const claimed=new Set([...r.stems,...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const lines=res.lines.filter(l=>!claimed.has(l.id))
	const masses=new Map(res.graph.masses.map(m=>[m.id,m]))
	const {shape,meets}=require('./crossings').geometry(im)
	const shapes=new Map(res.lines.map(l=>[l.id,shape(l.points)]))
	const rows=new Map()
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const id of row.lineIds)rows.set(id,t.id+'/'+i)
	const crossings=new Map()
	for(const e of res.graph.edges)for(const id of e.lineIds){
		if(!crossings.has(id))crossings.set(id,new Set())
		for(const v of [e.a,e.b])crossings.get(id).add(v)
	}
	const contacts=new Map()
	for(const [id,key] of rows)for(const n of crossings.get(id)||[]){
		if(!contacts.has(n))contacts.set(n,new Set())
		contacts.get(n).add(key)
	}
	const result=[]
	for(const u of r.unexplained.filter(u=>u.class==='cap-posibil'&&u.kind==='masă'&&!u.touches.stems.length&&!u.touches.heads.length&&!u.touches.beams.length&&!u.touches.barlines.length)){
		const m=masses.get(u.id)
		const mask=([x,y])=>m.runs.some(([a,b,c])=>a===Math.round(y)&&b<=Math.round(x)&&Math.round(x)<=c)
		for(const l of lines){
			const ns=crossings.get(l.id)||new Set()
			const incident=m.nodes.some(i=>ns.has(i))
			const ends=[l.points[0],l.points.at(-1)].filter(Boolean).filter(mask).length
			if(!incident||ends!==1)continue
			const crossed=new Set([...ns].filter(i=>!m.nodes.includes(i)).flatMap(i=>[...(contacts.get(i)||[])]))
			const cuts=[...new Set([...rows].filter(([id,key])=>crossed.has(key)&&shapes.has(id)&&meets(shapes.get(l.id),shapes.get(id))).map(t=>t[1]))]
			const at=new Set(u.touches.rows.map(t=>t.join('/')))
			const all=[...new Set([...at,...cuts])]
			if(!cuts.some(k=>!at.has(k))||all.length<2)continue
			const staff=Number(all[0].split('/')[0])
			if(all.some(k=>Number(k.split('/')[0])!==staff))continue
			const arms=res.graph.edges.filter(e=>m.nodes.includes(e.a)!==m.nodes.includes(e.b))
			const explained=arms.every(e=>e.lineIds.some(id=>id===l.id||rows.has(id)))
			const adjacent=u.touches.rows.some(([s,i])=>at.has(s+'/'+(i+1)))
			if(!explained&&!adjacent)continue
			const xy=[m.x,m.y].map(Math.round)
			if(!mask(xy))continue
			const terminal=[l.points[0],l.points.at(-1)].find(pt=>!mask(pt))
			const conflicts=lines.filter(t=>t!==l&&t.points.length&&[t.points[0],t.points.at(-1)].some(pt=>shared(terminal,pt,im))).map(t=>t.id)
			result.push({mass:m.id,line:l.id,staff,xy,cuts,conflicts})
		}
	}
	return result.filter(x=>!result.some(y=>y!==x&&(x.mass===y.mass||x.line===y.line)))
}

// Common ink in either raster decomposition, with no interpolation over paper.
function shared(p,q,im){
	const [x,y]=p.map(Math.round),[a,b]=q.map(Math.round)
	if(x!==a&&y!==b)return false
	for(let i=Math.min(x,a);i<=Math.max(x,a);i++)
		for(let j=Math.min(y,b);j<=Math.max(y,b);j++)
			if(!im.v[j*im.width+i])return false
	return true
}
module.exports.shared=shared
