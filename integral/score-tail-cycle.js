'use strict'
const {continuous}=require('./beam-sets')
// A connected graph with as many edges as vertices has one independent
// cycle. Trace each leaf to that cycle without deleting any page ink.
function cycle(g,s,frame,im,rows,es,at,tips){
	if(!rows||s.masses?.length||es.length!==at.size||tips.length<3)return
	if(tips.some(v=>g.nodes[v].kind!=='end'))return
	const reached=new Set([tips[0]])
	for(const v of reached)for(const e of at.get(v))reached.add(e.a+e.b-v)
	if(reached.size!==at.size)return
	const core=new Set(es),queue=new Set(tips),next=new Map()
	for(const v of queue)for(const e of at.get(v))if(core.delete(e)){
		const w=e.a+e.b-v
		next.set(v,w)
		if(at.get(w).filter(t=>core.has(t)).length===1)queue.add(w)
	}
	const coord=([a,b])=>v=>a*g.nodes[v].x+b*g.nodes[v].y
	const U=coord(frame.d),V=coord(frame.n)
	tips.sort((a,b)=>V(a)-V(b))
	const upper=tips[0],lower=tips.at(-1)
	for(const v of reached)if(v!==upper&&v!==lower&&!(V(upper)<V(v)&&V(v)<V(lower)))return
	const roots=tips.map(v=>{
		while(next.has(v))v=next.get(v)
		return v
	})
	const a=roots[0],b=roots.at(-1)
	if(!(V(a)<V(b)))return
	// Compare different attachment sites only. Two ends of a fork
	// attached at the same vertex need no internal ordering.
	for(let i=0;i<tips.length;i++)for(let j=i+1;j<tips.length;j++){
		if(roots[i]===roots[j])continue
		if(!(V(tips[i])<V(tips[j])&&U(tips[i])<U(tips[j])&&U(roots[i])<U(roots[j])))return
	}
	const selected=new Set(es),shared=[]
	for(const e of g.edges){
		if(selected.has(e)||!reached.has(e.a)&&!reached.has(e.b))continue
		if(g.nodes[e.a].kind==='end'||g.nodes[e.b].kind==='end'||!e.lineIds.some(i=>rows.has(i)))return
		shared.push(e.id)
	}
	if(!continuous(es,g.nodes,im))return
	const paths=new Map([[a,[]]])
	for(const [v,trail] of paths)for(const e of at.get(v)){
		const w=e.a+e.b-v
		if(core.has(e)&&!paths.has(w))paths.set(w,trail.concat(e.id))
	}
	if(!paths.has(b))return
	return {tips,roots,path:paths.get(b),cycle:[...core].map(e=>e.id),shared}
}
module.exports={cycle}
