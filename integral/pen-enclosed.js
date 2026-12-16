'use strict'
// A free graph fragment wholly inside a head, with neither a source
// primitive nor continuation, supplies no independent ledger witness.
function enclosed({r,g}){
	const claims=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const out=[]
	for(const u of r.unexplained){
		if(u.class!=='linie-suplimentară'||u.kind!=='trăsătură'||u.lineIds.length||
			u.ledgerHeads?.length!==1||claims.has(u.id)||!u.edges.length)continue
		const h=heads.get(u.ledgerHeads[0])
		if(!h||h.hollow!==false)continue
		const owners=g.masses.filter(m=>m.x===h.x&&m.y===h.y)
		if(owners.length!==1)continue
		const [m]=owners
		const inside=([x,y])=>m.runs.some(([j,l,b])=>Math.round(y)===j&&l<=Math.round(x)&&Math.round(x)<=b)
		const touches=([x,y])=>{
			for(const dx of [-1,0,1])for(const dy of [-1,0,1])if(inside([x+dx,y+dy]))return true
			return false
		}
		const es=u.edges.map(i=>byId.get(i))
		if(!es.every(e=>!e.lineIds.length&&e.points.length&&e.points.every(inside)&&[e.a,e.b].every(v=>{
			const n=g.nodes[v]
			return n.degree===1&&n.masses.length===1&&n.masses[0]===m.id&&n.pixels.length&&n.pixels.every(touches)
		})))continue
		out.push({item:u.id,head:h.id,mass:m.id,edges:u.edges})
	}
	return out
}
function defer(ctx){
	const proofs=enclosed(ctx)
	for(const proof of proofs){
		const u=ctx.r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===proof.item)
		u.enclosedLedger={proof,prior:{class:u.class,ledgerHeads:u.ledgerHeads}}
		delete u.class
		delete u.ledgerHeads
	}
	return proofs
}
module.exports={enclosed,defer}
