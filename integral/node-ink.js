'use strict'
// Recover the entire original foreground component of a degree-zero node.
// Any competing primitive or enclosed background invalidates this view.
function component(g,n,im){
	if(n.degree||n.masses.length||!n.pixels.length)return
	return island(g,[n],im)
}
function detachedEdge(g,e,im){
	if(e.a===e.b)return
	const ends=[g.nodes[e.a],g.nodes[e.b]]
	if(ends.some(n=>n.degree!==1||n.masses.length||!n.pixels.length))return
	return island(g,ends,im,e)
}
function island(g,ends,im,edge){
	const [n]=ends
	const w=im.width,key=([x,y])=>Math.round(x)+w*Math.round(y)
	const seen=new Set([key(n.pixels[0])])
	for(const k of seen){
		if(!im.v[k])return
		for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
			const x=k%w+dx,j=k+dx+dy*w
			if(x>=0&&x<w&&im.v[j])seen.add(j)
		}
	}
	const touches=p=>seen.has(key(p))
	if(!ends.every(t=>t.pixels.every(touches))||g.nodes.some(t=>!ends.includes(t)&&t.pixels.some(touches))||
		g.edges.some(e=>e!==edge&&(ends.some(t=>e.a===t.id||e.b===t.id)||e.points.some(touches))))return
	for(const m of g.masses)for(const [y,l,z] of m.runs)for(let x=l;x<=z;x++)if(seen.has(y*w+x))return
	const runs=[]
	let sx=0,sy=0,left=w,right=0
	for(const k of [...seen].sort((a,b)=>a-b)){
		const x=k%w,y=Math.floor(k/w),q=runs.at(-1)
		sx+=x
		sy+=y
		left=Math.min(x,left)
		right=Math.max(x,right)
		if(q&&q[0]===y&&q[2]+1===x)q[2]=x
		else runs.push([y,x,x])
	}
	// Four-connected complement of eight-connected ink, padded by its boundary.
	const top=runs[0][0],W=right-left+3,H=runs.at(-1)[0]-top+3
	const mask=new Uint8Array(W*H)
	for(const [y,l,z] of runs)mask.fill(1,(y-top+1)*W+l-left+1,(y-top+1)*W+z-left+2)
	const exterior=new Set([0])
	for(const k of exterior)for(const j of [k-W,k+W,k-1,k+1]){
		if(Math.abs(k%W-j%W)<=1&&mask[j]===0)exterior.add(j)
	}
	if(exterior.size+seen.size!==mask.length)return
	return {...(edge?{sourceEdge:edge.id}:{sourceNode:n.id}),x:sx/seen.size,y:sy/seen.size,area:seen.size,runs,nodes:[],holes:0,faces:[],through:[],lobes:[],saddles:[]}
}
module.exports={component,detachedEdge}
