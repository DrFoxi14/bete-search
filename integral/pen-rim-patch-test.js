'use strict'
const {patch}=require('./pen-rim-patch')
const {sampled}=require('./anchor-cycle')
const assert=require('node:assert/strict')
let count=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const reverse of [false,true]){
	const im={width:70,height:70,v:new Uint8Array(4900)}
	const point=(u,v)=>[35+u*d[0]-v*d[1],35+u*d[1]+v*d[0]]
	const nodes=[[-3,0],[-8,6],[1,15],[9,7],[3,0]].map(([u,v],i)=>{
		const [x,y]=point(u,v)
		return {id:i,x,y,pixels:[[x,y]],masses:i===0||i===4?[0]:[]}
	})
	const edges=[0,1,2,3].map(id=>{
		const a=reverse?id+1:id,b=reverse?id:id+1
		const e=sampled({id,a,b,points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		for(const [x,y] of e.points)im.v[Math.round(y)*70+Math.round(x)]=255
		return e
	})
	const runs=[]
	for(let i=-3;i<=3;i++){
		const [x,y]=point(i,0)
		runs.push([y,x,x])
		im.v[y*70+x]=255
	}
	const g={nodes,edges,masses:[{runs}]}
	assert.deepEqual(patch(g,edges,im).masses,[0])
	assert.equal(patch(g,edges.slice(1),im),undefined)
	nodes[0].masses.push(1)
	assert.equal(patch(g,edges,im),undefined)
	nodes[0].masses.pop()
	const cut=im.v.slice()
	cut[35*70+35]=0
	assert.equal(patch(g,edges,{...im,v:cut}),undefined)
	runs.splice(3,1)
	assert.equal(patch(g,edges,im),undefined)
	count++
}
console.log({count})
