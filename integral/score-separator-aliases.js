'use strict'
// Reference-only comparison. Require the exact same ink, labels, frame,
// non-bar links and inbound links. No overlap threshold or page exception.
const {maskAt}=require('../tools/muscima/mung')
function aliases(separators,byId){
	const groups=new Map(),unique=[]
	const signature=n=>{
		const pixels=[]
		for(let y=n.top;y<n.top+n.h;y++)for(let x=n.left;x<n.left+n.w;x++)if(maskAt(n,x,y))pixels.push([x,y])
		return [n.cls,n.left,n.top,n.w,n.h,pixels,n.data]
	}
	for(const n of separators){
		const bars=n.out.map(i=>byId.get(i)).filter(t=>/^barline/.test(t.cls))
		const ids=bars.map(t=>t.id),links=n.out.filter(i=>!ids.includes(i)).sort((a,b)=>a-b)
		const parts=bars.map(signature)
		if(!parts.length||parts.some(t=>!t[5].length)||bars.some(t=>t.out.length||t.in.length!==1||t.in[0]!==n.id)){
			unique.push(n)
			continue
		}
		const key=JSON.stringify([signature(n),links,n.in,parts])
		if(!groups.has(key)){
			unique.push(n)
			groups.set(key,[])
		}
		groups.get(key).push({separator:n.id,bars:ids,links,ink:parts.map(t=>t[5].length)})
	}
	return {unique,duplicates:[...groups.values()].filter(g=>g.length>1)}
}
module.exports={aliases}
