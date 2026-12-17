'use strict'
const assert=require('node:assert/strict')
const {interleave,witness}=require('./row-ports')
for(const d of [[1,0],[0,1],[-1,0],[0,-1],[.6,.8],[-.8,.6]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense],frame={d,n}
	const pt=(u,v)=>({x:u*d[0]+v*n[0],y:u*d[1]+v*n[1]})
	const port=(u,v)=>({...pt(u,v),pixels:[Object.values(pt(u,v))]})
	const a=pt(-2,-3),b=pt(1,2),h=pt(0,0),ports=[port(-6,-1),port(4,1)]
	assert(interleave(frame,h,a,b,ports))
	assert(interleave(frame,h,b,a,ports.slice().reverse()))
	assert(!interleave(frame,pt(5,0),a,b,ports))
	assert(!interleave(frame,h,a,b,[port(3,0),port(5,0)]))
	ports[0].pixels.push(Object.values(pt(-5,4)))
	assert(!interleave(frame,h,a,b,ports))
}
const im={width:15,height:15,v:new Uint8Array(225)}
const frame={d:[1,0],n:[0,1]},row={a:7,b:0}
const h={x:7,y:8},core=new Set()
for(let x=3;x<=11;x++)for(let y=4;y<=10;y++){
	core.add(x+y*15)
	im.v[x+y*15]=255
}
const node=(id,x)=>({id,x,y:7,pixels:[[x,7]]})
const g={edges:[{a:0,b:2},{a:1,b:3}],nodes:[node(0,3),node(1,11)]}
const m={nodes:[0,1],lobes:[{x:5,y:5},{x:9,y:9}],saddles:[{a:0,b:1,x:8,y:7}]}
const run=()=>witness(g,frame,row,m,h,{through:[[0,1]]},core,im)
assert(run())
for(const x of [3,11]){
	im.v[x+105]=0
	assert(!run())
	im.v[x+105]=255
}
g.nodes[0].pixels.push([3,5])
assert(!run())
g.nodes[0].pixels.pop()
const detached=4+4*15
for(const i of [1,15,16])core.delete(detached+i)
assert(!run())
console.log('row ports OK')
