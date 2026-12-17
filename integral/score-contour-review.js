'use strict'
const {systemBars}=require('./score-system-bars')
const space=require('./pen-space-contour')

// A missing event need not be a whole note. Ask only whether the ink
// supports that particular branch, leaving all other readings open.
function requests({model,conflicts},unit){
	const whole=4n*BigInt(unit),out=[]
	for(const t of model.blocked){
		if(!t.reasons.includes('empty')||t.reasons.includes('unordered-bars'))continue
		out.push({staff:t.staff,bars:t.bars,reason:'empty',blocked:t.open})
	}
	for(const {bars,requests} of conflicts)for(const {staff,id,target,witnesses,deltas} of requests){
		const options=deltas.flatMap((v,i)=>BigInt(v)===whole?[i]:[])
		if(options.length)out.push({staff,bars,reason:'parallel-deficit',id,target,witnesses,options})
	}
	return out
}
function review(input,im,m){
	const system=systemBars(input,im,m),r=input.relations
	const queries=requests(system,m.unit)
	const {d}=r.frame
	const windows=queries.map(q=>q.bars.map(i=>r.barlines.find(t=>t.id===i).U))
	const hits=(p,i)=>{
		const [lo,hi]=windows[i]
		return p.staves.includes(queries[i].staff)&&p.joints.every(v=>{
			const n=input.res.graph.nodes[v],u=d[0]*n.x+d[1]*n.y
			return lo<u&&u<hi
		})
	}
	// Keep competing cycles in the search even if they cross a boundary.
	const focused=queries.length?space.candidates(input,im,windows):[]
	const proofs=space.candidates(input,im)
	const retained=focused.filter(p=>proofs.some(t=>t.joints.join()===p.joints.join()))
	const responses=queries.map((q,i)=>({...q,proofs:retained.filter(p=>hits(p,i))}))
	return {proofs,responses}
}
function reconcile(responses,r,system){
	const requests=responses.map(({proofs,...q})=>{
		const answers=proofs.map(p=>{
			const signal=r.signals.find(t=>t.source==='pen-space-contour'&&t.proof.joints.join()===p.joints.join())
			if(!signal)throw Error('Missing contour proof')
			const head=signal.heads[0]
			const domain=system.model.contours?.domains.find(t=>t.head===head)
			const choice=domain?.choices.find(t=>t.staff===q.staff&&t.bars?.join()===q.bars.join())
			const placements=(choice?.placements||[]).filter(t=>q.reason==='empty'||q.options.includes(t.option)&&t.total===q.target)
			return {head,assumptions:choice?.assumptions||[],placements}
		})
		return {...q,answers}
	})
	return {conditional:true,reconstructed:false,requests}
}
module.exports={requests,review,reconcile}
