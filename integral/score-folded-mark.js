'use strict'
const {retire}=require('./pen-competing')
const {candidates}=require('./pen-folded-mark')
function project(base,trial){
	if(!trial.claims.length)return base
	const r=structuredClone(base.relations)
	for(const q of trial.claims){
		const s=r.stems.find(s=>s.id===q.stem)
		if(!s||s.heads.length!==1||s.heads[0]!==q.head||s.beams.length||r.symbols.some(t=>t.id===q.symbol))
			throw Error('Stale folded mark')
		const prior=retire(r,{stems:[q.stem],heads:[q.head]})
		const source='pen-folded-mark'
		r.symbols.push({source,id:q.symbol,staff:s.staff,kind:'pauză-pătrime',edges:q.edges,
			masses:[],strokes:[],hypothesis:true,duration:null,competingNote:true})
		r.signals.push({source,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:q.symbol,staves:q.staves,
			hypothesis:true,prior,readings:['notă','pauză de pătrime']})
	}
	return {...base,relations:r}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['folded-path-as-quarter-rest-or-note']}
	if(!trial.claims.length)return trial
	let next=1+Math.max(-1,...input.relations.symbols.map(t=>t.id))
	for(const q of trial.claims)q.symbol=next++
	const model=require('./score-system').resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='rest'&&t.ref===q.symbol)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>({kind:v.choices[i].reading,ticks:String(v.choices[i].ticks)}))
	}
	return trial
}
module.exports={review,project}
