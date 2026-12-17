'use strict'
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
function witness(g,es,rows,frame,im){
	const c=cycle(es)
	if(!c||c.roots.length!==2||new Set(c.rim.flatMap(ends)).size!==c.rim.length)return
	const sites=new Set(es.flatMap(ends))
	if([...sites].some(i=>g.nodes[i].masses.length))return
	if(g.edges.some(e=>!es.includes(e)&&ends(e).some(i=>sites.has(i))&&
		(!e.lineIds.some(i=>rows.has(i))||ends(e).some(i=>c.tips.includes(i)))))return
	if(!es.every(e=>e.points.length&&e.points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)])))return
	const coord=(i,d)=>g.nodes[i].x*d[0]+g.nodes[i].y*d[1]
	const level=i=>coord(i,frame.n)
	const [a,b]=c.roots.slice().sort((i,j)=>level(i)-level(j))
	if(level(a)>=level(b)||coord(a,frame.d)>=coord(b,frame.d))return
	const levels=c.rim.flatMap(e=>e.points.map(([x,y])=>x*frame.n[0]+y*frame.n[1]))
	function tips(i){
		const seen=new Set([i])
		for(const j of seen)for(const e of c.arms)if(ends(e).includes(j))for(const k of ends(e))seen.add(k)
		return c.tips.filter(k=>seen.has(k))
	}
	const upper=tips(a),lower=tips(b)
	if(!upper.length||!lower.length||upper.some(i=>level(i)>=Math.min(...levels))||
		lower.some(i=>level(i)<=Math.max(...levels)))return
	return {rim:c.rim.map(e=>e.id),roots:[a,b],upper,lower}
}
function candidates({relations:r,res},im){
	const out=[],g=res.graph
	for(const {symbol,head} of r.links.accidentalHead){
		const s=r.symbols.find(t=>t.id===symbol)
		if(s?.kind!=='becar-sau-diez'||s.masses?.length)continue
		const st=r.staves.find(t=>t.id===s.staff)
		if(!st||!r.heads.some(h=>h.id===head&&h.staff===s.staff))continue
		const proof=witness(g,s.edges.map(i=>g.edges[i]),new Set(st.rows.flatMap(t=>t.lineIds)),r.frame,im)
		if(proof)out.push({symbol,head,staff:s.staff,...proof})
	}
	return out
}
module.exports={witness,candidates}
