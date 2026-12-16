'use strict'
// Evaluation only. Keep the original annotations and all node IDs.
// Redirect only repeated dot links in a separate reference view.
function distinctDots(gt){
	const groups=new Map(),alias=new Map(),duplicates=[]
	for(const n of gt.nodes){
		if(n.cls!=='augmentationDot'||!n.in.length||!n.mask||n.mask.length!==n.w*n.h||!n.mask.some(Boolean))continue
		if(!n.in.every(i=>gt.byId.get(i)?.out.includes(n.id)))continue
		const sorted=a=>[...a].sort((a,b)=>a-b)
		const key=JSON.stringify([n.left,n.top,n.w,n.h,sorted(n.in),sorted(n.out),Array.from(n.mask)])
		if(!groups.has(key))groups.set(key,n.id)
		else{
			const first=groups.get(key)
			alias.set(n.id,first)
			duplicates.push({first,duplicate:n.id,owners:n.in})
		}
	}
	const nodes=gt.nodes.map(n=>{
		const out=n.out.filter(i=>!alias.has(i))
		return out.length===n.out.length?n:{...n,out}
	})
	return {reference:{...gt,nodes,byId:new Map(nodes.map(n=>[n.id,n]))},duplicates}
}
module.exports={distinctDots}
