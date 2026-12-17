'use strict'
const {candidates}=require('./pen-paper-owner')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,accidentalHead=r.links.accidentalHead.slice()
	for(const proof of trial.claims){
		const {head,symbol,staff,stem}=proof
		if(!r.heads.some(h=>h.id===head&&h.staff===staff&&h.stems.includes(stem))||
			!r.stems.some(s=>s.id===stem&&s.staff===staff&&s.heads.includes(head))||
			!r.symbols.some(s=>s.id===symbol&&s.staff===staff)||
			accidentalHead.some(t=>t.head===head||t.symbol===symbol))throw Error('Stale paper cell ownership')
		accidentalHead.push({head,symbol,staff,contact:'paper',source:'pen-paper-owner',hypothesis:true,proof})
	}
	return {...input,relations:{...r,links:{...r.links,accidentalHead}}}
}
module.exports={review,project}
