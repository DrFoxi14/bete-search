'use strict'
const {retire}=require('./pen-competing')
const {candidates}=require('./pen-crossed-fill')
function project(base,trial){
	if(!trial.claims.length)return base
	const r=structuredClone(base.relations)
	for(const q of trial.claims){
		const s=r.stems.find(t=>t.id===q.stem)
		if(!s||s.heads.join()!==q.heads.join()||s.beams.length||q.heads.some(i=>!r.heads.some(h=>h.id===i)))
			throw Error('Stale crossed fill')
		const prior=retire(r,{stems:[q.stem],heads:q.heads})
		prior.ledgers=[]
		for(const id of q.ledgers){
			const t=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===id)
			if(!t?.ledgerHeads?.every(i=>q.heads.includes(i)))throw Error('Stale ledger')
			prior.ledgers.push(structuredClone(base.relations.unexplained.find(u=>u.kind===t.kind&&u.id===id)))
			delete t.class
			delete t.ledgerHeads
		}
		r.signals.push({source:'pen-crossed-fill',kind:'atribuire-ambiguă',heads:[],stems:[],staves:q.staves,
			hypothesis:true,prior,readings:['acord cu umpleri diferite','semn cu trăsături încrucișate']})
	}
	return {...base,relations:r}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['mixed-fill-at-shared-crossing-as-unassigned-mark']}
	if(!trial.claims.length)return trial
	const model=require('./score-system').resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		q.duration=null
		q.conflicts=model.open.filter(t=>t.reason==='crossed-fill'&&t.ref===q.stem)
	}
	return trial
}
module.exports={review,project}
