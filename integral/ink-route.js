'use strict'
const {chain,evidence}=require('./beam-lanes')
const key=([x,y])=>Math.round(x)+','+Math.round(y)

// An edge sampled exclusively at a shared endpoint is still incident,
// but that sample alone provides no evidence of traversal.
function routes(ctx,im){
	const {g,raw}=ctx,{ink,valid}=evidence(ctx,im)
	const sites=g.nodes.map(n=>new Set([[n.x,n.y],...(n.pixels||[])].map(key)))
	return line=>{
		const es=ink(line)
		if(!es.length||chain(es))return
		const samples=new Set(raw.get(line).points.map(key))
		const paths=[],contacts=[]
		for(const e of es){
			const shared=e.points.map(key).filter(p=>samples.has(p))
			const endpoints=[e.a,e.b].filter(v=>shared.every(p=>sites[v].has(p)))
			if(!endpoints.length)paths.push(e)
			else if(endpoints.length===1)contacts.push({edge:e.id,node:endpoints[0]})
			else return
		}
		if(!paths.length||!contacts.length)return
		const vertices=chain(paths)
		if(!vertices||contacts.some(t=>!vertices.includes(t.node))||!valid(paths))return
		return {line,vertices,edges:paths.map(e=>e.id).sort((a,b)=>a-b),contacts:contacts.sort((a,b)=>a.edge-b.edge)}
	}
}
module.exports={routes}
