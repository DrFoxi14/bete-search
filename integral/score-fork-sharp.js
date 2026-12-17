'use strict'
const {candidates}=require('./pen-fork-sharp')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	const source='pen-fork-sharp'
	for(const proof of trial.claims){
		const {head,staff,stem,edges}=proof
		const h=r.heads.find(t=>t.id===head&&t.staff===staff)
		if(!h?.stems.includes(stem)||!r.stems.some(s=>s.id===stem&&s.heads.includes(head))||
			accidentalHead.some(t=>t.head===head)||symbols.some(s=>s.edges?.some(i=>edges.includes(i))))
			throw Error('Stale accidental association')
		const id=1+Math.max(-1,...symbols.map(t=>t.id))
		symbols.push({id,staff,kind:'diez',source,edges,masses:[],strokes:[],hypothesis:true,proof})
		accidentalHead.push({symbol:id,head,staff,source,contact:'rim',hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={review,project}
