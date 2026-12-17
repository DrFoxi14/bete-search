'use strict'
const ports=require('./score-ledger-ports')
const {candidates}=require('./pen-ledger-ports')
function review(input,im,previous){
	const base=ports.project(input,previous.ledgerPorts)
	const r=base.relations,claims=[]
	for(const q of candidates(base,im,undefined,true)){
		const h=r.heads.find(t=>t.id===q.head)
		const staff=r.staves.find(s=>s.id===q.staff)
		// Positions are in spaces relative to the centre row. The first
		// exterior space does not require a ledger.
		const level=q.side*h.pos-(staff.rows.length-1)/2
		if(!Number.isInteger(2*level)||level<1)continue
		if(previous.ledgerCore.claims.some(t=>t.head===q.head)||r.unexplained.some(t=>t.ledgerHeads?.includes(q.head)))continue
		claims.push({...q,level,staffChoices:ports.owners(r,h),position:null,unassigned:true})
	}
	return {conditional:true,reconstructed:false,claims}
}
module.exports={review,project:ports.project}
