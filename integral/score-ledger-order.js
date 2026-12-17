'use strict'
const {candidates,divided}=require('./pen-ledger-order')
const ports=require('./score-ledger-ports')
function review(input,im,previous){
	const base=ports.project(input,previous.ledgerPorts),r=base.relations
	const claims=[]
	const conflict=q=>{
		const h=r.heads.find(h=>h.id===q.inner)
		const limit=(r.staves.find(t=>t.id===q.staff).rows.length-1)/2+1
		return Number.isFinite(h.pos)&&q.side*h.pos>=0&&q.side*h.pos<limit
	}
	for(const q of candidates(base,im)){
		if(!conflict(q))continue
		const shaft=previous.ledgerChain.claims.find(t=>t.stem===q.stem&&t.side===q.side&&
			q.edges.every(i=>t.evidence.includes(i)&&!t.lines.some(l=>l.edges.includes(i))))
		if(shaft){
			claims.push({...q,reason:'shaft-overlap',owners:[],unassigned:true})
		}else if(q.witness!==null&&q.beyond.length===1){
			claims.push({...q,reason:'outer-crossing',owners:q.beyond,unassigned:true})
		}
	}
	for(const q of divided(base,im)){
		if(!conflict(q))continue
		for(const id of q.ids)claims.push({...q,id,reason:'divided-dots',prior:[q.inner],owners:[],unassigned:true})
	}
	return {conditional:true,reconstructed:false,claims}
}
function project(base,trial){
	const r=base.relations,byId=new Map()
	for(const q of trial.claims){
		if(byId.has(q.id))throw Error('Competing ledger ownership changes')
		byId.set(q.id,q)
	}
	const unexplained=r.unexplained.map(t=>{
		const q=t.kind==='trăsătură'&&byId.get(t.id)
		if(!q)return t
		if(t.class!=='linie-suplimentară'||t.ledgerHeads?.join()!==q.prior.join())throw Error('Stale ledger owners')
		// Incidence alone does not choose between adjacent staves.
		const alternatives=q.owners.map(head=>{
			const h=r.heads.find(h=>h.id===head)
			return {head,staffChoices:ports.owners(r,h),position:null,unassigned:true}
		})
		const ledgerHeads=q.owners.filter(id=>Number.isFinite(r.heads.find(h=>h.id===id).pos))
		return {...t,ledgerHeads,ledgerAlternatives:alternatives,hypothesis:true}
	})
	return {...base,relations:{...r,unexplained}}
}
module.exports={review,project}
