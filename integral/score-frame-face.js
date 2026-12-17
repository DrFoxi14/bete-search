'use strict'
const {candidates}=require('./pen-frame-face')
const {retire}=require('./pen-competing')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=structuredClone(input.relations),g=input.res.graph
	for(const q of trial.claims){
		const prior=retire(r,{heads:[q.head],stems:[q.stem]})
		const [a,b]=q.tips.map(i=>g.nodes[i])
		const id=1+Math.max(-1,...r.barlines.map(b=>b.id))
		r.barlines.push({id,lineId:q.line,lineIds:[q.line],staves:[q.staff],x1:a.x,y1:a.y,x2:b.x,y2:b.y,
			source:'pen-frame-face',hypothesis:true,proof:q})
		r.signals.push({kind:'atribuire-ambiguă',source:'pen-frame-face',hypothesis:true,prior,proof:q,
			heads:[],stems:[],staves:[q.staff],bar:id,readings:['contur cu bară','cap gol cu poziție contradictorie']})
	}
	return {...input,relations:r}
}
module.exports={review,project}
