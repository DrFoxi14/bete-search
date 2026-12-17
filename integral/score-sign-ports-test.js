'use strict'
const assert=require('node:assert/strict')
const {opposed,project}=require('./score-sign-ports')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1])for(const stretch of [1,2,3]){
	const n=[-d[1]*parity,d[0]*parity],frame={d,n}
	const pt=(u,v)=>[16+u*d[0]+v*n[0],16+u*d[1]+v*n[1]]
	const nodes=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-2-2*stretch],[2,4],[1,5],[3,5],[-4,-4],[4,-2]].map(([u,v],id)=>{
		const [x,y]=pt(u,v)
		return {id,x,y,pixels:[[x,y]]}
	})
	const im={width:32,height:32,v:new Uint8Array(32*32)}
	const edges=[[0,1],[1,2],[2,3],[3,0],[0,4],[2,5],[5,6],[5,7],[0,8],[1,9]].map(([a,b],id)=>{
		const points=[]
		let {x,y}=nodes[a]
		for(;;){
			points.push([x,y])
			im.v[x+32*y]=1
			if(x===nodes[b].x&&y===nodes[b].y)break
			x+=Math.sign(nodes[b].x-x)
			y+=Math.sign(nodes[b].y-y)
		}
		return {a,b,id,points}
	})
	const mass={id:0,nodes:[0,1],runs:edges[0].points.map(([x,y])=>[y,x,x])}
	const g={nodes,edges,masses:[mass]}
	const check=(edges,masses=[])=>opposed(g,{edges,masses},frame,im)
	const sign=[0,1,2,3,4,5,6,7]
	assert.deepEqual(check(sign).lower,[6,7])
	assert.deepEqual(check(sign.slice(1),[0]).roots,[0,2])
	assert(!check(sign.slice(1)))
	assert(!check([...sign,8]))
	assert(!check([...sign,9]))
	assert(!check(sign.slice(0,5)))
	const [x,y]=edges[0].points[1]
	im.v[x+32*y]=0
	assert(!check(sign))
	assert(!check(sign.slice(1),[0]))
}
const q={symbol:0,head:1,staff:0,kind:'becar'}
const input={relations:{symbols:[{id:0,staff:0,kind:'becar-sau-diez'}],links:{accidentalHead:[{symbol:0,head:1}]}}}
assert.throws(()=>project(input,{claims:[{...q,head:2}]}))
assert.throws(()=>project(input,{claims:[q,q]}))
assert.equal(input.relations.symbols[0].kind,'becar-sau-diez')
console.log('Opposed ports, fork order, shared mass, frames and missing ink OK')
