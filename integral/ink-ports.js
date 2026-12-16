'use strict'
const {sampled}=require('./anchor-cycle')
// Check a mass against its declared ports without modifying its mask.
// Only unused foreground may connect the core to its incident nodes.
function portSupport(g,im){
	const w=im.width,occupied=new Uint8Array(im.v.length)
	const key=([x,y])=>Math.round(x)+w*Math.round(y)
	for(const m of g.masses)for(const [y,x,z] of m.runs)occupied.fill(1,y*w+x,y*w+z+1)
	for(const n of g.nodes)for(const p of n.pixels)occupied[key(p)]=1
	for(const e of g.edges)for(const p of sampled(e).points)occupied[key(p)]=1
	return m=>{
		const core=new Set(),ports=new Set()
		for(const [y,x,z] of m.runs)for(let i=x;i<=z;i++)core.add(y*w+i)
		for(const i of m.nodes)for(const p of g.nodes[i].pixels)ports.add(key(p))
		if(!core.size||!ports.size||[...core,...ports].some(k=>!im.v[k]))return false
		const seen=new Set([core.values().next().value])
		function visit(k,free){
			for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
				const x=k%w+dx,j=k+dx+dy*w
				if(x<0||x>=w||seen.has(j)||!im.v[j])continue
				if(core.has(j)||free&&(ports.has(j)||!occupied[j]))seen.add(j)
			}
		}
		for(const k of seen)visit(k,false)
		if(seen.size!==core.size)return false
		for(const k of seen){
			ports.delete(k)
			if(!ports.size)return true
			visit(k,true)
		}
		return false
	}
}
module.exports={portSupport}
