'use strict'
// The two observed staff ports bracket both lobes in reading order.
// In staff-step order both lobes bracket the entire pair of ports.
// Reject ties and check the recorded junction samples as well as their sites.
function interleave(frame,h,a,b,ports){
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const u=p=>dot(p,frame.d),v=p=>dot(p,frame.n)
	const between=(x,y,z)=>Math.min(x,z)<y&&y<Math.max(x,z)
	if(!between(u(a),u(h),u(b))||!between(v(a),v(h),v(b)))return false
	const groups=ports.map(p=>[p,...p.pixels.map(([x,y])=>({x,y}))])
	if(!groups.flat().every(p=>between(v(a),v(p),v(b))))return false
	const left=p=>u(p)<Math.min(u(a),u(b)),right=p=>u(p)>Math.max(u(a),u(b))
	return groups[0].every(left)&&groups[1].every(right)||groups[1].every(left)&&groups[0].every(right)
}
function witness(g,frame,row,m,h,b,core,im){
	const w=im.width,key=(x,y)=>Math.round(x)+Math.round(y)*w
	const start=key(h.x,h.y)
	if(!core.has(start)||!b.through||b.through.length!==1)return
	const pair=b.through[0],ports=[]
	for(const id of pair){
		const e=g.edges[id]
		const hits=[e.a,e.b].filter(i=>m.nodes.includes(i))
		if(hits.length!==1)return
		const node=g.nodes[hits[0]]
		if(!node.pixels.length||node.pixels.some(([x,y])=>!im.v[key(x,y)]))return
		ports.push(node)
	}
	if(ports.length!==2||ports[0]===ports[1])return
	const side=p=>p.x*frame.n[0]+p.y*frame.n[1]-row.a-row.b*(p.x*frame.d[0]+p.y*frame.d[1])
	const spans=[]
	for(const saddle of m.saddles||[]){
		const a=m.lobes[saddle.a],c=m.lobes[saddle.b]
		if(![a,c,saddle].every(p=>core.has(key(p.x,p.y))))continue
		if(side(a)*side(c)>=0||!interleave(frame,h,a,c,ports))continue
		spans.push({lobes:[[a.x,a.y],[c.x,c.y]],saddle:[saddle.x,saddle.y]})
	}
	if(!spans.length)return
	// A detached lobe or a route via unrelated ink cannot supply this proof.
	const allowed=new Set(core)
	for(const node of ports)for(const [x,y] of node.pixels)allowed.add(key(x,y))
	const seen=new Set([start])
	for(const p of seen)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
		if(p%w+i<0||p%w+i>=w)continue
		const q=p+i+j*w
		if(allowed.has(q)&&im.v[q])seen.add(q)
	}
	if(seen.size!==allowed.size)return
	return {edges:pair,ports:ports.map(p=>({id:p.id,pixels:p.pixels})),spans}
}
module.exports={interleave,witness}
