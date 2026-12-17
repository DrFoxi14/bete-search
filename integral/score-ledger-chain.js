'use strict'
const {candidates}=require('./pen-ledger-chain')
const {owners}=require('./score-ledger-ports')
function review(input,im,previous){
	const r=input.relations
	const used=new Set([...previous.ledgerPorts.claims,...previous.ledgerArm.claims].flatMap(t=>t.ids))
	const claims=candidates(input,im).filter(q=>q.lines.every(t=>!used.has(t.id))).map(q=>{
		const notes=q.lines[0].heads.map(head=>{
			const h=r.heads.find(h=>h.id===head)
			return {head,staffChoices:owners(r,h),lines:q.lines.filter(t=>t.heads.includes(head)).map(t=>t.id),position:null,unassigned:true}
		})
		return {...q,notes}
	})
	return {conditional:true,reconstructed:false,claims}
}
function project(base,trial){
	const r=base.relations,byId=new Map()
	for(const q of trial.claims)for(const t of q.lines){
		if(byId.has(t.id))throw Error('Competing ledger chains')
		byId.set(t.id,{ledgerHeads:t.heads,staves:[q.staff]})
	}
	const unexplained=r.unexplained.map(t=>{
		const change=t.kind==='trăsătură'&&byId.get(t.id)
		if(!change)return t
		if(t.class)throw Error('Occupied chord crossing')
		return {...t,...change,class:'linie-suplimentară',hypothesis:true}
	})
	return {...base,relations:{...r,unexplained}}
}
module.exports={review,project}
