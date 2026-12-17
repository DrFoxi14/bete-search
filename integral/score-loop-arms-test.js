'use strict'
const assert=require('node:assert/strict')
const {arms}=require('./score-loop-arms')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(u,v)=>[16+u*d[0]+v*n[0],16+u*d[1]+v*n[1]]
	const nodes=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-6],[2,6],[7,2],[-7,2],[-2,0],[2,0]].map(([u,v],id)=>{
		const [x,y]=pt(u,v)
		return {id,x,y,kind:id===4||id===5?'end':'junction',pixels:[[x,y]]}
	})
	const edges=[],at=nodes.map(()=>[]),im={width:32,height:32,v:new Uint8Array(32*32)}
	function edge(a,b,lineIds=[]){
		const points=[]
		let {x,y}=nodes[a]
		for(;;){
			points.push([x,y])
			im.v[x+32*y]=1
			if(x===nodes[b].x&&y===nodes[b].y)break
			x+=Math.sign(nodes[b].x-x)
			y+=Math.sign(nodes[b].y-y)
		}
		const e={a,b,id:edges.length,points,lineIds}
		edges.push(e)
		at[a].push(e)
		at[b].push(e)
	}
	for(const [a,b] of [[0,1],[1,9],[9,2],[2,3],[3,8],[8,0],[0,4]])edge(a,b)
	const face=(id,edges,vs)=>({id,boundary:{edges,masses:[]},runs:vs.flatMap(v=>[-1,0,1].map(u=>{
		const [x,y]=pt(u,v)
		return [y,x,x]
	}))})
	const whole=[face(0,[0,1,2,3,4,5],[-1,0,1])]
	const check=(faces=whole)=>arms({nodes,edges},at,faces,{d,n},new Set([10]),im)
	assert.equal(check().kind,'bemol')
	edge(2,6,[10])
	assert.equal(check(),undefined)
	edge(2,7,[10])
	assert.equal(check().kind,'bemol')
	edge(8,9,[10])
	const split=[face(0,[0,1,5,9],[-1]),face(1,[2,3,4,9],[1])]
	assert.deepEqual(check(split).faces,[0,1])
	edge(2,5)
	assert.equal(check(split).kind,'becar')
	const [x,y]=pt(-2,-4)
	im.v[y*32+x]=0
	assert.equal(check(split),undefined)
}
console.log('Loop arms, split cells, row continuations and missing ink OK')
