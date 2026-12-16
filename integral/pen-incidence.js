'use strict'
// Conditional projection under an explicit no-cross-staff assumption.
// Keep the original reading in the input and in each alternative.
function options(r){
	const out=[]
	for(const s of r.stems){
		const signals=r.signals.filter(t=>t.kind==='portativ-ambiguu'&&t.stems?.includes(s.id)&&t.incidence?.rows?.length)
		if(!signals.length||signals.some(t=>t.stems.length!==1))continue
		const contacts=signals.flatMap(t=>t.incidence.rows)
		const targets=[...new Set(contacts.map(([staff])=>staff))]
		if(targets.length!==1)continue
		const [staff]=targets,system=r.staves.find(t=>t.id===staff)
		if(!system||contacts.some(([,i])=>!Number.isInteger(i)||!system.rows[i]))continue
		if(signals.some(t=>!t.staves.includes(staff)))continue
		const heads=s.heads.map(id=>r.heads.find(h=>h.id===id))
		if(!heads.length||heads.some(h=>!h||h.stems.length!==1||h.stems[0]!==s.id))continue
		if(heads.some(h=>h.staff!=null&&h.staff!==staff&&!signals.some(t=>t.staves.includes(h.staff))))continue
		if(!heads.some(h=>h.staff!==staff))continue
		const prior=heads.map(h=>({head:h.id,staff:h.staff??null}))
		const staves=[...new Set(signals.flatMap(t=>t.staves))].sort((a,b)=>a-b)
		out.push({stem:s.id,heads:s.heads,staff,prior,staves,rows:[...new Set(contacts.map(([,i])=>i))].sort((a,b)=>a-b),
			assumption:'no-cross-staff',conditional:true})
	}
	return out
}
function project(r,option){
	const s=r.stems.find(s=>s.id===option.stem)
	const heads=r.heads.filter(h=>option.heads.includes(h.id))
	const links=r.links.headStem.filter(a=>a.stemId===s.id)
	const prior=structuredClone({stem:s,heads,links})
	for(const h of heads){
		h.duration=null
		if(h.staff===option.staff)continue
		h.staff=option.staff
		h.hypothesis=true
		for(const k of ['u','v','pos'])delete h[k]
		for(const link of links.filter(a=>a.headId===h.id)){
			delete link.pos
			delete link.v
			link.hypothesis=true
		}
	}
	if(s.staff!==option.staff){
		s.staff=option.staff
		s.hypothesis=true
		for(const k of ['u','vTop','vBottom','length'])delete s[k]
	}
	r.signals.push({kind:'lectură-incidență',heads:option.heads,stems:[s.id],staves:option.staves,
		proof:option,prior,hypothesis:true,note:'Lectură condiționată de apartenența capetelor și tijei la același portativ. Notația pe două portative rămâne posibilă.'})
}
module.exports={options,project}
