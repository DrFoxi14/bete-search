'use strict'
const {candidates}=require('./pen-tip-pair')
function project(base,trial){
	if(!trial.claims.length)return base
	const r=base.relations,signals=r.signals.slice()
	for(const q of trial.claims){
		const s=r.stems.find(s=>s.id===q.stem)
		signals.push({source:'pen-tip-pair',kind:'steag-ambiguu',stems:[s.id],heads:s.heads,flags:2,
			hypothesis:true,items:q.items.map(id=>({kind:'trăsătură',id})),proof:q})
	}
	return {...base,relations:{...r,signals}}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im)}
	if(!trial.claims.length)return trial
	const model=require('./score-system').resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>{
			const c=v.choices[i]
			return {beams:c.count,flags:c.flag,ticks:String(c.ticks)}
		})
	}
	return trial
}
module.exports={review,project}
