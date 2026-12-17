'use strict'
const {candidates}=require('./pen-gap-dot')
function project(base,trial){
	const r=base.relations,signals=r.signals.slice(),heads=r.heads.slice()
	for(const q of trial.claims){
		const i=heads.findIndex(h=>h.id===q.head),h=heads[i]
		if(!h||h.staff!==q.staff||!h.stems.includes(q.stem)||signals.some(t=>t.items?.some(j=>j.kind==='masă'&&j.id===q.mass)))
			throw Error('Stale exterior dot')
		heads[i]={...h,duration:null,hypothesis:true}
		signals.push({source:'pen-gap-dot',kind:'punct-ambiguu',heads:[q.head],stems:[q.stem],dots:1,
			hypothesis:true,items:[{kind:'masă',id:q.mass}],readings:['fără punct','un punct']})
	}
	return {...base,relations:{...r,heads,signals}}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['interstaff-mark-as-optional-dot']}
	if(!trial.claims.length)return trial
	const model=require('./score-system').resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>({dots:v.choices[i].d,ticks:String(v.choices[i].ticks)}))
		q.conflicts=model.open.filter(t=>t.staff===q.staff&&t.ref===q.stem)
	}
	return trial
}
module.exports={review,project}
