'use strict'
const assert=require('node:assert/strict')
const {passage}=require('./chord-row-continuation')
for(const angle of [0,Math.PI/2,Math.PI,1.3])for(const parity of [-1,1]){
	const a=Math.cos(angle),b=Math.sin(angle)
	const nodes=[[0,0],[-1,-3],[6,1],[1,4],[-5,1]].map(([u,v])=>({x:a*u-b*v*parity,y:b*u+a*v*parity}))
	const U=p=>p.x*a+p.y*b
	const edges=nodes.slice(1).map(({x,y},i)=>({id:i,a:0,b:i+1,points:[[0,0],[x,y]],lineIds:[0,1]}))
	const rows=[{lineIds:[1]}],at=[[edges[2],edges[1],edges[3],edges[0]]]
	const test=()=>passage({nodes},at,0,edges[0],0,rows,U)
	assert.equal(test().next,edges[2])
	edges[1].lineIds=[0]
	assert.equal(test(),undefined)
	edges[1].lineIds=[0,1]
	rows.push({lineIds:[1]})
	assert.equal(test(),undefined)
	rows.pop()
	at[0].pop()
	assert.equal(test(),undefined)
}
