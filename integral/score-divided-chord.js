'use strict'
const {candidates}=require('./pen-divided-chord')
function review(input,im,previous,m){
	const claims=[]
	for(const q of candidates(input,im)){
		if(!previous.ledgerOrder.claims.some(t=>t.reason==='divided-dots'&&t.id===q.parts[1].ledger&&t.inner===q.inner))continue
		const v=m.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		if(!v||v.heads.length!==1||v.heads[0]!==q.inner)continue
		// One time variable for the entire chord, including both dots.
		const readings=v.retained.flatMap(i=>{
			const c=v.choices[i]
			if(!c.hollow||c.count||c.flag||c.unlinked||![0,1].includes(c.d))return []
			if(BigInt(c.ticks)!==BigInt(m.unit)*BigInt(2+c.d))return []
			return [{choice:i,ticks:c.ticks,dots:c.d?q.parts.map(t=>t.dot):[]}]
		})
		claims.push({...q,unit:m.unit,readings,unassigned:true,duration:null})
	}
	return {conditional:true,reconstructed:false,claims}
}
// Separate graph for evaluating a chord reading. The original timing
// variable stays on the shaft. Never turn its two dots into a double dot.
function project(base,trial){
	const r=base.relations,heads=r.heads.slice(),stems=r.stems.slice(),headStem=r.links.headStem.slice()
	const signals=r.signals.slice(),unexplained=r.unexplained.slice()
	for(const q of trial.claims){
		const si=stems.findIndex(s=>s.id===q.stem),s=stems[si]
		const hi=heads.findIndex(h=>h.id===q.inner)
		const li=headStem.findIndex(t=>t.stemId===q.stem&&t.headId===q.inner)
		const di=signals.findIndex(t=>t.kind==='punct-ambiguu'&&t.heads?.includes(q.inner)&&
			t.items?.length===2&&q.parts.every(p=>t.items.some(i=>i.kind==='masă'&&i.id===p.dot)))
		const ui=unexplained.findIndex(t=>t.kind==='trăsătură'&&t.id===q.parts[1].ledger&&t.class==='linie-suplimentară')
		if(hi<0||li<0||di<0||ui<0||s?.heads.length!==1||s.heads[0]!==q.inner||unexplained[ui].ledgerHeads?.length)
			throw Error('Stale divided chord evidence')
		const ids=[q.inner,1+Math.max(...heads.map(h=>h.id))]
		stems[si]={...s,heads:ids,hypothesis:true}
		for(const [i,p] of q.parts.entries()){
			const id=ids[i]
			heads[i?heads.length:hi]={id,staff:q.staff,...p.point,stems:[s.id],size:[0,0],hollow:true,
				duration:null,pos:null,hypothesis:true,source:'pen-divided-chord',alternatives:[]}
			headStem[i?headStem.length:li]={headId:id,stemId:s.id,hollow:true,hypothesis:true,contact:'paired-faces'}
		}
		signals[di]={...signals[di],heads:ids,hypothesis:true,dotOwners:q.parts.map((p,i)=>({mass:p.dot,head:ids[i]}))}
		unexplained[ui]={...unexplained[ui],ledgerHeads:[ids[1]],hypothesis:true}
	}
	return {...base,relations:{...r,heads,stems,links:{...r.links,headStem},signals,unexplained}}
}
module.exports={review,project}
