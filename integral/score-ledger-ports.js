'use strict'
const ports=require('./pen-ledger-ports')
const crossing=require('./pen-ledger-shaft')
function owners(r,h){
	const u=h.x*r.frame.d[0]+h.y*r.frame.d[1],v=h.x*r.frame.n[0]+h.y*r.frame.n[1]
	const at=row=>row.a+row.b*u
	const staves=r.staves.filter(s=>s.id===h.staff||s.U0<=u&&u<=s.U1)
	const before=staves.filter(s=>at(s.rows.at(-1))<v).sort((a,b)=>at(b.rows.at(-1))-at(a.rows.at(-1)))
	const after=staves.filter(s=>at(s.rows[0])>v).sort((a,b)=>at(a.rows[0])-at(b.rows[0]))
	const inside=staves.filter(s=>at(s.rows[0])<=v&&v<=at(s.rows.at(-1)))
	return [...new Set([h.staff,...[before[0],after[0],...inside].filter(Boolean).map(s=>s.id)])]
}
function review(input,im){
	const r=input.relations
	const graph=require('./pen-motifs').primitives(input.res)
	const claims=[...ports.candidates(input,im,graph),...crossing.candidates(input,im,graph)]
	const overlay=project(input,{claims})
	const merged=[],deferred=[]
	for(const unit of require('./pen-ledger-units').units(overlay,im,graph)){
		const h=r.heads.find(t=>t.id===unit.head)
		const conflict=h.stems.some(i=>r.stems.find(s=>s.id===i)?.staff!==h.staff)
		const overlap=claims.some(q=>q.ids.length>1&&q.ids.some(i=>unit.ids.includes(i)))
		if(conflict||overlap)deferred.push({...unit,reason:conflict?'staff-conflict':'competing-join'})
		else merged.push(unit)
	}
	const groups=[]
	for(const head of new Set([...claims,...merged].map(t=>t.head))){
		const indices=claims.flatMap((t,i)=>t.head===head?[i]:[])
		const h=r.heads.find(t=>t.id===head)
		const ownersForHead=owners(r,h)
		const items=overlay.relations.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.includes(head))
		const joined=merged.filter(t=>t.head===head).map(t=>t.ids)
		const bundles=joined.concat(indices.map(i=>claims[i].ids).filter(a=>a.length>1))
		const ids=new Set(bundles.flat())
		const untouched=items.filter(t=>!ids.has(t.id)).map(t=>t.id)
		const units=bundles.concat(untouched.map(id=>[id]))
		groups.push({head,indices,units,staffChoices:ownersForHead,unassigned:true,position:null})
	}
	return {conditional:true,reconstructed:false,claims,groups,merged,deferred}
}
// Preserve the physical fragments and their individual ink samples.
// Only the logical view groups arms. Never draw an interpolated bridge.
function project(input,trial){
	const r=input.relations,byId=new Map()
	for(const q of trial.claims)for(const id of q.ids){
		if(byId.has(id))throw Error('Competing ledger claims')
		byId.set(id,q)
	}
	const unexplained=r.unexplained.map(t=>{
		const q=t.kind==='trăsătură'&&byId.get(t.id)
		if(!q||q.prior.length&&t.ledgerHeads?.includes(q.head))return t
		return {...t,class:'linie-suplimentară',ledgerHeads:[q.head],hypothesis:true}
	})
	return {...input,relations:{...r,unexplained}}
}
module.exports={review,project,owners}
