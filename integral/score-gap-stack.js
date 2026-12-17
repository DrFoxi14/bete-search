'use strict'
const {candidates}=require('./pen-gap-stack')
const {resolve}=require('./score-system')
function project(base,trial){
	const view=require('./score-gap-staff').project(base,trial)
	const unexplained=view.relations.unexplained
	for(const q of trial.claims)for(const level of q.levels){
		const i=unexplained.findIndex(t=>t.kind==='trăsătură'&&t.id===level.stroke)
		const t=unexplained[i]
		if(!t||t.edges.join()!==level.edges.join()||t.class&&t.class!=='linie-suplimentară')throw Error('Stale ledger stack')
		unexplained[i]={...t,hypothesis:true,class:'linie-suplimentară',ledgerHeads:[q.head],staves:[q.staff],measures:[]}
	}
	return view
}
function review(input,im,ledger){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im,ledger),
		assumptions:['ordered-ledgers-face-staff','single-staff-event','neighboring-cross-staff-stems']}
	if(!trial.claims.length)return trial
	const model=resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>String(v.choices[i].ticks))
		q.conflicts=model.open.filter(t=>t.ref===q.stem&&(t.staff===q.staff||t.staff===q.original))
	}
	return trial
}
module.exports={review,project}
