'use strict'
const {retire}=require('./pen-competing')
const profile=require('./pen-detached-profile')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const pending=r.stems.filter(s=>!s.heads.length&&s.beams.length&&s.headPoint)
	if(!pending.length)return []
	const {edges,at}=primitives(res),out=[],g=res.graph
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	for(const t of r.stems){
		if(t.beams.length||!t.headPoint||!t.freePoint||t.lineIds.length!==1)continue
		const h=r.heads.find(q=>q.id===only(t.heads))
		if(!h||only(h.stems)!==t.id||h.staff!==t.staff||!pending.some(s=>s.staff===t.staff))continue
		if(r.links.accidentalHead?.some(l=>l.head===h.id||l.headId===h.id))continue
		const signals=r.signals.filter(z=>z.stems?.includes(t.id)||z.heads?.includes(h.id))
		if(signals.some(z=>z.source||z.heads?.some(i=>i!==h.id)||z.stems?.some(i=>i!==t.id)))continue
		const path=g.edges.filter(e=>edges.get(e.id).includes(t.lineIds[0]))
		if(path.length!==2)continue
		const v=only([path[0].a,path[0].b].filter(i=>[path[1].a,path[1].b].includes(i)))
		if(v===undefined||!g.nodes[v].through.some(pair=>path.every(e=>pair.includes(e.id))))continue
		const ends=path.map(e=>g.nodes[e.a+e.b-v])
		if(!ends.every(n=>at.get(n.id).length===1&&!n.masses.length)||
			![t.headPoint,t.freePoint].every(([x,y])=>ends.some(n=>n.x===x&&n.y===y)))continue
		const projected={...r,heads:r.heads.filter(q=>q!==h),stems:r.stems.filter(q=>q!==t)}
		for(const p of profile.candidates({res,relations:projected},im)){
			if(!path.every(e=>p.path.includes(e.id)))continue
			const target=pending.find(q=>q.id===p.stem),u=U(target.headPoint)
			const other=p.profile.map(w=>U(r.stems.find(q=>q.id===w.stem).headPoint))
			if(!other.some(k=>k<u)||!other.some(k=>k>u))continue
			out.push({...p,other:t.id,head:h.id,intersection:v})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.other===q.other)))
}
function apply(input,p){
	const r=input.relations
	const competing=retire(r,{heads:[p.head],stems:[p.other]})
	profile.apply(input,p)
	const signal=r.signals.at(-1)
	signal.competing=competing
	signal.source=r.heads.at(-1).source='pen-detached-conflict'
	signal.readings=['cap separat','tijă separată cu propriul cap']
}
module.exports={candidates,apply}
