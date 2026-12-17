'use strict'
const {candidates}=require('./pen-repeated-loop')
const {retire}=require('./pen-competing')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=structuredClone(input.relations)
	for(const q of trial.claims){
		const prior=retire(r,{heads:[q.head],stems:[q.stem]})
		r.signals.push({kind:'atribuire-ambiguă',source:'pen-repeated-loop',hypothesis:true,prior,proof:q,
			heads:[],stems:[],staves:[q.staff],readings:['semn repetat pe portative diferite','cap gol cu tijă']})
	}
	return {...input,relations:r}
}
module.exports={review,project}
