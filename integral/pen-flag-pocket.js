'use strict'
const {pixels}=require('./gap-mass')
const only=a=>a?.length===1?a[0]:undefined
function enclosed(m,f,im){
	const index=([x,y])=>y*im.width+x
	const wall=new Set(pixels(m).map(index)),paper=new Set(pixels(f).map(index))
	if(!paper.size||!wall.size)return false
	for(const k of wall)if(!im.v[k])return false
	const seen=new Set([paper.values().next().value])
	for(const k of seen){
		if(im.v[k]||k%im.width===0||k%im.width===im.width-1||k<im.width||k>=im.v.length-im.width)return false
		for(const n of [k+1,k-1,k+im.width,k-im.width]){
			if(paper.has(n))seen.add(n)
			else if(!wall.has(n))return false
		}
	}
	return seen.size===paper.size
}
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h?.hollow||only(h.stems)!==s.id||s.beams.length||s.beamCount||h.alternatives?.some(a=>a.fill!=null))continue
		const flag=only(r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))
		if(!flag||only(flag.stems)!==s.id||only(flag.heads)!==h.id||!flag.items?.length||!(flag.flags>0))continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y))
		if(!m||flag.items.some(t=>t.kind==='masă'&&t.id===m.id))continue
		const faces=m.faces.map(id=>g.faces[id])
		if(!faces.length||!faces.every(f=>!f.boundary.edges.length&&only(f.boundary.masses)===m.id&&enclosed(m,f,im)))continue
		out.push({head:h.id,stem:s.id,mass:m.id,faces:m.faces,flags:flag.flags})
	}
	return out
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head)
	r.signals.push({kind:'umplere-condiționată',source:'pen-flag-pocket',heads:[p.head],stems:[p.stem],proof:p,priorDuration:h.duration,hypothesis:true})
	h.duration=null
}
module.exports={enclosed,candidates,apply}
