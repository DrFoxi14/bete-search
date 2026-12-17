'use strict'
const {retire}=require('./pen-competing')
const {candidates}=require('./pen-isolated-owner')
function project(base,trial){
	if(!trial.claims.length)return base
	const r=structuredClone(base.relations)
	for(const q of trial.claims){
		const s=r.stems.find(s=>s.id===q.stem),h=r.heads.find(h=>h.id===q.head)
		if(!s||!h||s.heads.length!==1||s.heads[0]!==q.head||h.stems.length!==1||h.stems[0]!==q.stem||
			s.staff===h.staff||!q.staves.includes(s.staff)||!q.staves.includes(h.staff)||s.beams.length)
			throw Error('Stale isolated pair')
		const prior=retire(r,{stems:[q.stem],heads:[q.head]})
		r.signals.push({source:'pen-isolated-owner',kind:'atribuire-ambiguă',heads:[],stems:[],staves:q.staves,
			hypothesis:true,prior,readings:['eveniment între portative','semn neatribuit']})
	}
	return {...base,relations:r}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['isolated-disputed-pairs-as-unassigned-marks']}
	if(!trial.claims.length)return trial
	const model=require('./score-system').resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		q.duration=null
		q.conflicts=model.open.filter(t=>t.reason==='isolated-owner'&&t.ref===q.head)
	}
	return trial
}
module.exports={review,project}
