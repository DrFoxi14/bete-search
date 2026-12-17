'use strict'
const assert=require('node:assert/strict')
const {leaves}=require('./chord-leaf')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity],U=([a,b])=>[16+a*d[0]+b*n[0],16+a*d[1]+b*n[1]]
	const im={width:33,height:33,v:new Uint8Array(33*33)}
	const nodes=[[0,-9],[0,0],[0,5],[0,9],[6,-6]].map((p,id)=>{
		const [x,y]=U(p)
		return {id,x,y,masses:[],kind:id===4||id===3?'end':'junction',through:[],pixels:[[x,y]]}
	})
	const edges=[[0,1],[1,2],[2,3],[1,4]].map(([a,b],id)=>{
		const {x,y}=nodes[a],dx=nodes[b].x-x,dy=nodes[b].y-y
		const length=Math.max(Math.abs(dx),Math.abs(dy))
		const points=Array.from({length:length+1},(_,i)=>[x+i*dx/length,y+i*dy/length])
		for(const [u,v] of points)im.v[v*im.width+u]=1
		return {id,a,b,points,lineIds:[0]}
	})
	nodes[1].through=[[0,1]]
	nodes[2].through=[[1,2]]
	const at=nodes.map(t=>edges.filter(e=>e.a===t.id||e.b===t.id))
	const head=U([4,-9])
	const s={id:0,staff:0,lineId:0,heads:[0],beams:[],headPoint:U([0,-9]),freePoint:U([0,9])}
	const r={frame:{d,n},heads:[{id:0,x:head[0],y:head[1],staff:0,stems:[0]}],stems:[s],
		staves:[{id:0,rows:[-10,0,10].map(v=>({a:16*(n[0]+n[1])+v,b:0,lineIds:[]}))}],symbols:[]}
	const test=()=>leaves({nodes,edges},r,at,im)
	assert.equal(test().length,1)
	nodes[3].kind='attach'
	assert.deepEqual(test(),[])
	nodes[3].kind='end'
	nodes[2].masses=[1]
	assert.deepEqual(test(),[])
	nodes[2].masses=[]
	nodes[2].through=[]
	assert.deepEqual(test(),[])
	nodes[2].through=[[1,2]]
	r.symbols.push({edges:[3]})
	assert.deepEqual(test(),[])
	r.symbols=[]
	r.heads[0].stems=[]
	assert.deepEqual(test(),[])
}
