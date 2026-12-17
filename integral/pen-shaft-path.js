'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
// A junction is a patch of pixels. Join the two incident samples
// inside that patch, keeping a witness for connectivity only.
function join(a,b,node,im){
	const w=im.width,key=([x,y])=>y*w+x
	const first=key(a),last=key(b)
	const patch=new Set(node.pixels.map(p=>key(p.map(Math.round))))
	patch.add(last)
	const prev=new Map([[first,null]])
	for(const k of prev.keys()){
		if(k===last){
			const path=[]
			for(let j=k;j!==first;j=prev.get(j))path.push([j%w,Math.floor(j/w)])
			return path.reverse()
		}
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const x=k%w+dx,j=k+dx+dy*w
			if(x>=0&&x<w&&!prev.has(j)&&patch.has(j)&&im.v[j])prev.set(j,k)
		}
	}
}
function paths({res,relations:r},im,ports=false){
	const g=res.graph,{at,edges}=primitives(res),points=new Map()
	for(const n of g.nodes){
		const k=[n.x,n.y].join()
		points.set(k,points.has(k)?null:n)
	}
	const results=[]
	for(const s of r.stems){
		let a=points.get([s.x1,s.y1].join()),b=points.get([s.x2,s.y2].join())
		if(!a||!b||a===b)continue
		let mass
		if(ports){
			if(s.inkPath||!s.freePoint||!s.headPoint||s.heads.length!==1)continue
			const h=r.heads.find(t=>t.id===s.heads[0]&&only(t.stems)===s.id)
			if(!h)continue
			mass=only(g.masses.filter(t=>t.x===h.x&&t.y===h.y))
			const endpoints=[a,b]
			a=points.get(s.freePoint.join())
			if(!mass||!a||a.degree!==1||a.masses.length||!endpoints.includes(a))continue
			const tip=points.get(s.headPoint.join())
			if(!tip||a===tip||!endpoints.includes(tip)||tip.degree!==1||tip.masses.length)continue
		}
		const owns=e=>edges.get(e.id).some(i=>s.lineIds.includes(i))
		let node=a,e=only((at.get(a.id)||[]).filter(owns))
		const seen=new Set(),walk=[],pixels=[[a.x,a.y].map(Math.round)]
		while(e&&(ports?!node.masses.length:node!==b)&&!seen.has(node.id)){
			seen.add(node.id)
			if(!supported([e],g.nodes,im))break
			const pts=sampled(e).points.map(p=>p.map(Math.round))
			if(e.b===node.id)pts.reverse()
			if(!pts.length)break
			if(pixels.length){
				const patch=join(pixels.at(-1),pts[0],node,im)
				if(!patch)break
				pixels.push(...patch)
			}
			for(const p of pts)if(!pixels.length||p[0]!==pixels.at(-1)[0]||p[1]!==pixels.at(-1)[1])pixels.push(p)
			walk.push(e.id)
			node=g.nodes[e.a+e.b-node.id]
			let pair=only(node.through.filter(p=>p.includes(e.id)))
			if(ports&&!pair&&node.through.length){
				const paired=node.through.flat()
				const rest=at.get(node.id).filter(t=>!paired.includes(t.id))
				if(rest.length===2&&rest.includes(e)&&new Set(paired).size===paired.length)pair=rest.map(t=>t.id)
			}
			e=only(at.get(node.id).filter(t=>t!==e&&owns(t)&&(pair?pair.includes(t.id):node.degree===2)))
		}
		if(ports){
			if(only(node.masses)!==mass.id||!mass.nodes.includes(node.id))continue
			b=node
		}
		if(node!==b||pixels.length<2)continue
		const finish=join(pixels.at(-1),[b.x,b.y].map(Math.round),b,im)
		if(!finish)continue
		pixels.push(...finish)
		// Avoid counting a junction twice when its raster witness backtracks.
		const simple=[],positions=new Map()
		for(const p of pixels){
			const k=p.join()
			if(positions.has(k)){
				while(simple.length>positions.get(k)+1)positions.delete(simple.pop().join())
			}else{
				positions.set(k,simple.length)
				simple.push(p)
			}
		}
		if(simple.length<2)continue
		if(pixels.some(([x,y],j)=>!im.v[y*im.width+x]||j&&(Math.abs(x-pixels[j-1][0])>1||Math.abs(y-pixels[j-1][1])>1)))continue
		// Keep the original segment whenever it has a complete ink witness.
		const chord=sampled({points:[[s.x1,s.y1],[s.x2,s.y2]]})
		const gap=chord.points.find(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)])
		if(!gap)continue
		results.push({gap:gap.map(Math.round),stem:s.id,from:a.id,to:b.id,edges:walk,pixels:simple})
	}
	return results
}
module.exports={paths,join}
