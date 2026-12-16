'use strict'
// Flood the supplied ink in the local staff frame. Only the ordering
// of the two seeds, their first common component and the exit matters.
function join(m,a,b,exit,n,im){
	const level=(x,y)=>x*n[0]+y*n[1]
	const cells=new Map()
	for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++)cells.set([x,y].join(),{x,y,z:level(x,y)})
	for(const p of [a,b])for(const [x,y] of p.pixels){
		if(!im.v[y*im.width+x])return
		cells.set([x,y].join(),{x,y,z:level(x,y)})
	}
	const seed=p=>cells.get([Math.round(p.x),Math.round(p.y)].join())
	const left=seed(a),right=seed(b)
	if(!left||!right||left===right)return
	const limit=level(exit.x,exit.y),start=Math.max(left.z,right.z)
	if(start>=limit)return
	const seen=new Set(),parent=new Map()
	function root(c){
		while(parent.has(c))c=parent.get(c)
		return c
	}
	for(const c of [...cells.values()].sort((p,q)=>p.z-q.z)){
		if(c.z>=limit)return
		seen.add(c)
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const peer=cells.get([c.x+dx,c.y+dy].join())
			if(!seen.has(peer))continue
			const u=root(peer),v=root(c)
			if(u!==v)parent.set(u,v)
		}
		if(root(left)===root(right))return c.z>start?{seeds:[a.id,b.id],merge:[c.x,c.y]}:undefined
	}
}
module.exports={join}
