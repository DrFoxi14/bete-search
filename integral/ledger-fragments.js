'use strict'
const prior=require('./ledger-obligation')
const {evidence}=require('./beam-lanes')
function hooks(ctx,im){
	const {r}=ctx,{byId,valid}=evidence(ctx,im)
	const reserved=new Set(r.signals.flatMap(t=>t.items?.filter(q=>q.kind==='trăsătură').map(q=>q.id)||[]))
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	function review(supports,s,h,U,D){
		if(supports.some(t=>t.class!=='linie-suplimentară'||t.kind!=='trăsătură'||reserved.has(t.id)||
			t.ledgerHeads?.length!==1||t.ledgerHeads[0]!==h.id||!t.edges.length||
			t.touches.heads.some(i=>i!==h.id)||t.touches.stems.some(i=>i!==s.id)||
			t.touches.beams.length||t.touches.barlines.length||t.touches.rows.length))return
		const pieces=new Set(supports.flatMap(t=>t.edges))
		if([...pieces].some(i=>used.has(i)))return
		if(r.unexplained.some(t=>!supports.includes(t)&&t.edges?.some(i=>pieces.has(i))))return
		const edges=[...pieces].map(i=>byId.get(i))
		// Adjacent fragments can jointly span the head, even if neither
		// crosses it alone. Only join them through a shared graph vertex.
		const pending=new Set(edges),parts=[]
		while(pending.size){
			const first=pending.values().next().value
			const vertices=new Set([first.a]),part=[]
			let left=false,right=false
			for(const v of vertices)for(const e of pending){
				if(e.a!==v&&e.b!==v)continue
				vertices.add(e.a+e.b-v)
				part.push(e.id)
				pending.delete(e)
				for(const [x,y] of e.points){
					const p={x,y}
					if(D(p)<=0||D(p)>=D(h))continue
					if(U(p)<=U(h))left=true
					if(U(p)>=U(h))right=true
				}
			}
			if(left&&right||!valid(part.map(i=>byId.get(i))))return
			parts.push({edges:part.sort((a,b)=>a-b),left,right})
		}
		return {fragments:supports.map(t=>t.id),parts}
	}
	return prior.hooks(ctx,im,review)
}
const merge=(ctx,proof)=>prior.merge(ctx,proof,'ledger-fragments')
// An old ledger assignment can outlive a retracted note. A missing
// assignment is different from an explicit list with no surviving owner.
function reconcile(r){
	const active=new Set(r.heads.map(h=>h.id))
	for(const t of r.unexplained){
		if(t.class!=='linie-suplimentară'||!t.ledgerHeads?.length)continue
		const retained=t.ledgerHeads.filter(i=>active.has(i))
		if(retained.length===t.ledgerHeads.length)continue
		t.previousLedger={class:t.class,heads:t.ledgerHeads}
		if(retained.length)t.ledgerHeads=retained
		else{
			delete t.ledgerHeads
			delete t.class
		}
	}
}
module.exports={hooks,merge,reconcile}
