'use strict'
const {candidates}=require('./pen-ledger-core')
const ports=require('./score-ledger-ports')
function review(input,im,previous){
	const base=ports.project(input,previous)
	const graph=require('./pen-motifs').primitives(base.res)
	const detached=candidates(base,im,graph)
	const attached=require('./pen-ledger-root').candidates(base,im,graph)
	const all=[...detached,...attached]
	const claims=all.filter(q=>!all.some(t=>t!==q&&(t.head===q.head||t.edges.some(i=>q.edges.includes(i))))).map(q=>{
		const h=base.relations.heads.find(h=>h.id===q.head)
		return {...q,staffChoices:ports.owners(base.relations,h),position:null,unassigned:true}
	})
	return {conditional:true,reconstructed:false,claims}
}
// Evaluation view only. Keep the original edges and store the ordered walk
// separately so a polyline sampler cannot interpolate between unrelated tips.
function project(base,trial){
	const {res,relations:r}=base,g=res.graph
	const edges=g.edges.slice(),unexplained=r.unexplained.slice()
	let next=unexplained.reduce((m,t)=>Math.max(m,t.id),-1)+1
	for(const q of trial.claims){
		const id=edges.length
		edges.push({id,a:q.tips[0],b:q.tips[1],points:q.pixels,lineIds:q.common,derivedFrom:q.edges})
		unexplained.push({id:next++,kind:'trăsătură',class:'linie-suplimentară',edges:[id],lineIds:q.common,
			ledgerHeads:[q.head],staves:[q.staff],hypothesis:true,source:'pen-ledger-core'})
	}
	return {...base,res:{...res,graph:{...g,edges}},relations:{...r,unexplained}}
}
module.exports={review,project}
