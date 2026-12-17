'use strict'
const {candidates}=require('./pen-opposed-tails')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice()
	for(const proof of trial.claims){
		const {symbol,head,staff}=proof
		const i=symbols.findIndex(s=>s.id===symbol&&s.staff===staff)
		if(symbols[i]?.kind!=='becar-sau-diez'||!r.links.accidentalHead.some(t=>t.symbol===symbol&&t.head===head))
			throw Error('Stale opposed tails')
		symbols[i]={...symbols[i],kind:'becar',hypothesis:true,opposedTails:proof}
	}
	return {...input,relations:{...r,symbols}}
}
module.exports={review,project}
