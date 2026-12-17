'use strict'
const assert=require('node:assert/strict')
const {review}=require('./score-paired-tails')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(a,b)=>d.map((v,i)=>8+a*v+b*n[i])
	const im={width:17,height:17,v:new Uint8Array(289)}
	const index=([x,y])=>x+y*im.width
	const nodes=[[-2,-2],[2,-2],[2,2],[0,2],[-3,-5],[3,5],[0,3],[4,-2]].map(([u,v],id)=>{
		const [x,y]=pt(u,v)
		return {id,x,y,kind:[4,5,6].includes(id)?'end':'junction',pixels:[[x,y]]}
	})
	const edges=[[0,1],[1,2],[2,3],[3,0],[4,0],[5,2],[6,3],[1,7]].map(([a,b],id)=>{
		const {x,y}=nodes[a],dx=nodes[b].x-x,dy=nodes[b].y-y
		const count=Math.max(Math.abs(dx),Math.abs(dy))
		const points=Array.from({length:count+1},(_,i)=>[x+Math.round(i*dx/count),y+Math.round(i*dy/count)])
		for(const p of points)im.v[index(p)]=1
		return {id,a,b,points,lineIds:[id]}
	})
	const symbol={staff:0,id:1,kind:'becar-sau-diez',edges:[0,1,2,3,4,5,6],masses:[]}
	const r={frame:{d,n},symbols:[symbol],heads:[{id:2,staff:0}],links:{accidentalHead:[{symbol:1,head:2}]},
		staves:[{id:0,rows:[{lineIds:[7]}]}]}
	const run=()=>review({relations:r,res:{graph:{nodes,edges}}},im).claims
	const [q]=run()
	assert.deepEqual(q.cycle,[0,1,2,3])
	assert.deepEqual(q.roots,[0,3,2])
	assert.deepEqual(q.shared,[7])
	assert.deepEqual(q.tips,[4,6,5])
	// Closing an internal gap needs an observed edge, not just its endpoints.
	symbol.edges.splice(1,1)
	assert.deepEqual(run()[0].restored,[1])
	assert(!symbol.edges.includes(1))
	edges[1].lineIds=[7]
	assert.deepEqual(run(),[])
	edges[1].lineIds=[1]
	symbol.edges.splice(1,0,1)
	edges[7].lineIds=[]
	assert.deepEqual(run(),[])
	edges[7].lineIds=[7]
	symbol.edges.pop()
	assert.deepEqual(run(),[])
	symbol.edges.push(6)
	// Move the middle tip beyond the last, preserving the cycle.
	const [x,y]=pt(4,3)
	nodes[6]={...nodes[6],x,y,pixels:[[x,y]]}
	edges[6].points=[pt(0,3),pt(1,3),pt(2,3),pt(3,3),pt(4,3)]
	for(const p of edges[6].points)im.v[index(p)]=1
	assert.deepEqual(run(),[])
}
