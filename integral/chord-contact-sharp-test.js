'use strict'
const assert=require('node:assert/strict')
const {surround,bridge}=require('./chord-contact-sharp')
for(const a of [0,Math.PI/2,1.1,Math.PI])for(const parity of [-1,1]){
	const d=[Math.cos(a),Math.sin(a)],n=[-parity*d[1],parity*d[0]]
	const xy=(u,v)=>({x:u*d[0]+v*n[0],y:u*d[1]+v*n[1]})
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const tips=[[-1,-5],[2,-4],[-7,-1],[-6,1],[4,-1],[-2,5],[1,6]].map(t=>xy(...t))
	const test=(pts,port)=>surround(pts,port,[xy(0,0)],U,V)
	assert(test(tips,xy(5,1)))
	assert(!test(tips,xy(-5,1)))
	assert(!test(tips.slice(1),xy(5,1)))
	assert(!test([...tips.slice(1),tips[2]],xy(5,1)))
	assert(!test(tips.map((_,i)=>xy(i+1,i+1)),xy(5,1)))
}
const im={width:10,height:10,v:new Uint8Array(100)}
const port={x:1,y:3},h={x:7,y:4},mass={runs:[[4,6,8]]}
for(let x=1;x<=8;x++)im.v[40+x]=1
im.v[31]=1
assert.deepEqual(bridge(port,h,mass,im).at(-1),[6,4])
im.v[44]=0
for(let x=1;x<=8;x++)im.v[50+x]=1
assert.equal(bridge(port,h,mass,im),undefined)
const {body}=require('./chord-contact-sharp')
const g={edges:[[0,1],[1,2],[2,0],[1,3],[2,4],[0,5],[5,6]].map(([a,b])=>({a,b}))}
const proof={edges:g.edges.map((_,i)=>i),tips:[3],port:4}
assert.deepEqual(body(g,proof),[0,1,2,3,4])
assert.equal(proof.edges.length,7)
