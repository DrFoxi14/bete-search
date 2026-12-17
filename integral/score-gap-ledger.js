'use strict'
const {candidates}=require('./pen-gap-ledger')
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['cross-staff-context','free-stroke-is-ledger-not-articulation-or-slur']}
}
function project(base,trial){
	const r=base.relations,unexplained=r.unexplained.slice()
	for(const q of trial.claims){
		const i=unexplained.findIndex(t=>t.kind==='trăsătură'&&t.id===q.stroke)
		const t=unexplained[i]
		if(!t||t.class||t.edges.length!==1||t.edges[0]!==q.edge||!r.heads.some(h=>h.id===q.head&&h.staff===q.staff))
			throw Error('Stale interstaff ledger')
		unexplained[i]={...t,class:'linie-suplimentară',ledgerHeads:[q.head],hypothesis:true}
	}
	return {...base,relations:{...r,unexplained}}
}
module.exports={review,project}
