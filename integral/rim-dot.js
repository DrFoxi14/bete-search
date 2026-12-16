'use strict'
const {carriers}=require('./rim-carrier')
const {isolated}=require('./chord-dots')
const {evidence,chain}=require('./beam-lanes')
function rimDots(ctx,im){
	const {g,r}=ctx
	const {ink,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const out=[]
	for(const c of carriers(ctx,im,true)){
		const p=c.proof,f=g.faces[p.faces[0]]
		const u=strokes.find(t=>t.id===p.stroke)
		const [contact]=u.stemContacts
		const s=ctx.isolated.find(q=>q.id===contact.stem)
		if(!s||s.staff!==c.staff||s.heads.length!==1||s.lineIds.length!==1||!s.headPoint||!s.freePoint)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||h.hollow||h.staff!==c.staff||h.stems.length!==1||h.stems[0]!==s.id)continue
		if(r.links.accidentalHead.some(q=>q.head===h.id)||r.links.beamStem.some(q=>q.stemId===s.id))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id)||t.near?.includes(s.id))
		if(signals.length!==1||signals[0].kind!=='tijă-din-grindă'||signals[0].heads?.length!==1||signals[0].stems?.length!==1)continue
		const old=ink(s.lineIds[0]),path=chain(old)
		if(!path||!old.every(e=>p.rim.includes(e.id)))continue
		const at=(v,a)=>g.nodes[v].x===a[0]&&g.nodes[v].y===a[1]
		if(!at(p.root,s.headPoint)||![path[0],path.at(-1)].some(v=>at(v,s.freePoint)))continue
		const staff=r.staves.find(t=>t.id===s.staff)
		const band=q=>staff.rows.filter(l=>V(q)>l.a+l.b*U(q)).length
		const left=Math.max(U(f),U(g.nodes[p.root]))
		if(U(h)<=left||band(h)!==band(f))continue
		const stop=Math.min(...r.barlines.filter(t=>t.staves.includes(s.staff)&&t.U>left).map(t=>t.U),
			...r.heads.filter(q=>q!==h&&q.staff===s.staff&&U(q)>left).map(U))
		if(!Number.isFinite(stop)||U(h)>=stop)continue
		const masses=g.masses.filter(m=>U(m)>left&&U(m)<stop&&band(m)===band(f)&&isolated(m,im))
		if(masses.length!==1||masses[0].x!==h.x||masses[0].y!==h.y)continue
		const mass=masses[0].id
		if(r.symbols.some(t=>t.masses?.includes(mass))||r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===mass)))continue
		out.push({...c,replace:{head:h.id,stem:s.id,mass}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.replace.stem===c.replace.stem||t.replace.mass===c.replace.mass)))
}
module.exports={rimDots}
