'use strict'
const {candidates}=require('./pen-system-trace')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,barlines=r.barlines.slice(),staffSignals=r.staffSignals.slice()
	for(const proof of trial.claims){
		const l=input.res.lines.find(t=>t.id===proof.line)
		const [x1,y1]=l.points[0],[x2,y2]=l.points.at(-1)
		const id=1+Math.max(-1,...barlines.map(b=>b.id))
		// No metric time boundary U until ownership and missing contacts are resolved.
		barlines.push({id,lineId:l.id,lineIds:[l.id],x1,y1,x2,y2,staves:proof.staves,multi:proof.staves.length>1,
			source:'pen-system-trace',proof,hypothesis:true,thickness:l.thickness})
		staffSignals.push({kind:'limită-candidată',barline:id,staves:proof.staves,hypothesis:true,
			competingBeams:[],competingStems:[],previous:[],missing:proof.missing})
	}
	return {...input,relations:{...r,barlines,staffSignals}}
}
module.exports={review,project}
