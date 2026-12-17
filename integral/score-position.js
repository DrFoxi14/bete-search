'use strict'
const {positions,forkPosition}=require('./pen-position')
const unique=values=>[...new Set(values)].sort((a,b)=>a-b)
// Index zero is the first row. The next space is 1, the next row is 2.
function domain(proofs,partial){
	return unique(proofs.flatMap(t=>{
		const i=2*t.row+Number(t.kind==='space')
		return t.kind==='line'||partial?[i-1,i,i+1]:[i]
	}))
}
function intervals(a,b){
	return unique(a.flatMap(x=>b.map(y=>x-y)))
}
function clefs(r,s){
	const signs=r.symbols.filter(t=>t.staff===s.id&&['cheie-do','cheie-sol','cheie-fa'].includes(t.kind))
	return signs.flatMap(t=>s.rows.map((_,row)=>({symbol:t.id,row,kind:t.kind,
		origin:2*row+({'cheie-do':28,'cheie-sol':32,'cheie-fa':24})[t.kind]})))
}
function diatonic(origin,index){
	const value=origin-index
	return 'CDEFGAB'[(value%7+7)%7]+Math.floor(value/7)
}
function review(input,im,m,model,prior){
	const r=input.relations,proofs=positions(input,im)
	const heads=[]
	for(const h of r.heads){
		const support=proofs.filter(p=>p.head===h.id)
		if(!support.length)continue
		const partial=!!h.hypothesis||!!h.split
		heads.push({head:h.id,staff:h.staff,partial,support,indices:domain(support,partial),unassigned:true})
	}
	const anchors=r.staves.map(s=>({staff:s.id,choices:clefs(r,s)}))
	const steps=[]
	const byId=new Map(heads.map(t=>[t.head,t]))
	for(const s of model.sides){
		const path=s.events.map(id=>({id,v:m.vars[id]})).sort((a,b)=>a.v.lo-b.v.lo)
		for(let i=1;i<path.length;i++){
			const a=path[i-1],b=path[i]
			if(!(a.v.hi<b.v.lo))continue
			const pair=[a,b].map(({v})=>v.kind==='stem'&&v.heads?.length===1&&byId.get(v.heads[0]))
			if(!pair.every(t=>t&&t.staff===s.staff)||pair[0]===pair[1])continue
			steps.push({staff:s.staff,bars:s.bars,events:[a.id,b.id],heads:pair.map(t=>t.head),deltas:intervals(pair[0].indices,pair[1].indices)})
		}
	}
	const forks=[]
	for(const [proposal,q] of prior.rowForks.proposals.entries()){
		const sites=q.pairs[0].notes.map(n=>forkPosition(input,im,q.staff,n))
		if(!sites.every(Boolean))continue
		const indices=sites.map(t=>2*t.row+Number(t.kind==='space'))
		const choices=anchors.find(t=>t.staff===q.staff).choices
		forks.push({proposal,staff:q.staff,sites,indices,delta:indices[0]-indices[1],
			spellings:choices.map(t=>({...t,names:indices.map(i=>diatonic(t.origin,i))}))})
	}
	return {conditional:true,reconstructed:false,assumptions:['correct-head-ownership','complete-core-or-adjacent-row','shared-clef-without-octave-shift','no-ledger-extension'],
		heads,anchors,steps,forks}
}
module.exports={review,domain,intervals,diatonic}
