'use strict'
const assert=require('node:assert/strict')
const {witness}=require('./pen-opposed-tails')
for(const sign of [-1,1])for(const stretch of [1,2,3])for(let turn=0;turn<4;turn++){
	const move=(x,y)=>{
		x*=sign
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const frame={d:move(1,0),n:move(0,1)}
	const nodes=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-2-2*stretch],[2,3],[1,4],[3,4],[4,-2]].map(([u,v])=>{
		const [x,y]=move(u,v)
		return {x:x+16,y:y+16,masses:[]}
	})
	const im={width:32,v:new Uint8Array(32*32)}
	const edges=[[0,1],[1,2],[2,3],[3,0],[0,4],[2,5],[5,6],[5,7],[1,8]].map(([a,b],id)=>{
		const points=[]
		let {x,y}=nodes[a]
		for(;;){
			points.push([x,y])
			im.v[x+32*y]=1
			if(x===nodes[b].x&&y===nodes[b].y)break
			x+=Math.sign(nodes[b].x-x)
			y+=Math.sign(nodes[b].y-y)
		}
		return {a,b,id,points,lineIds:[]}
	})
	const check=(es,all=es)=>witness({nodes,edges:all},es,new Set([7]),frame,im)
	const fork=edges.slice(0,-1)
	assert.deepEqual(check(fork).lower,[6,7])
	assert.deepEqual(check(fork.slice(0,-1)).lower,[6])
	assert(!check(edges))
	assert(!check(fork,edges))
	edges.at(-1).lineIds=[7]
	assert(check(fork,edges))
	assert(!check(fork.slice(1)))
	nodes[0].masses.push(1)
	assert(!check(fork))
	nodes[0].masses.pop()
	const [x,y]=edges[0].points[1]
	im.v[x+32*y]=0
	assert(!check(fork))
}
