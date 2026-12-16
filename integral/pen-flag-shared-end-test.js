'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-shared-end')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const swap of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const nodes=[],edges=[]
	function node(x,y){
		const [a,b]=point([x,y])
		nodes.push({id:nodes.length,x:a,y:b,pixels:[[a,b]],masses:[],through:[]})
		return nodes.at(-1).id
	}
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		return e.id
	}
	const a=node(15,28),b=node(15,20),c=node(15,12),tip=node(15,8)
	const u=node(20,20),v=node(19,12),end=node(16,8)
	const shaft=[add(a,b,0),add(b,c,0),add(c,tip,0)]
	const arm=[add(u,v,1),add(v,end,1)]
	add(a,node(9,28),2)
	add(b,u,3)
	add(c,v,4)
	const mass={id:0,nodes:[tip,end],runs:[tip,end].map(i=>[nodes[i].y,nodes[i].x,nodes[i].x])}
	const stroke=(id,es,rows)=>({id,edges:es,lineIds:[id],kind:'trăsătură',staves:[0],
		touches:{heads:[],stems:[],barlines:[],beams:[],masses:[0],rows:rows.map(i=>[0,reverse?2-i:i])}})
	const rows=[{lineIds:[2]},{lineIds:[3]},{lineIds:[4]}]
	if(reverse)rows.reverse()
	const s={id:0,staff:0,lineIds:[0],heads:[0],beams:[]}
	const [x,y]=point([15,33])
	const [ox,oy]=point([15,30])
	const r={signals:[],beams:[],symbols:[],unexplained:[stroke(0,shaft,[0,1,2]),stroke(1,arm,[1,2])],
		stems:[s],heads:[{id:0,staff:0,stems:[0],duration:1,x,y}],staves:[{id:0,rows}],
		frame:{n:[x-ox,y-oy]},links:{headStem:[{headId:0,stemId:0}]}}
	if(swap)r.unexplained.reverse()
	const input={res:{lines:[],graph:{nodes,edges,masses:[mass]}},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	assert.equal(proofs[0].arm.stroke,1)
	const before=structuredClone(input.res)
	r.heads[0].x=nodes[tip].x
	r.heads[0].y=nodes[tip].y
	assert.equal(candidates(input,im).length,0)
	Object.assign(r.heads[0],{x,y})
	nodes[tip].through=[]
	const [i,j]=edges[arm[0]].points[2]
	im.v[Math.round(j)*size+Math.round(i)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(j)*size+Math.round(i)]=1
	mass.nodes.pop()
	assert.equal(candidates(input,im).length,0)
	mass.nodes.push(end)
	r.unexplained.push({...stroke(2,arm,[1,2]),lineIds:[2]})
	assert.equal(candidates(input,im).length,0)
	r.unexplained.pop()
	apply(input,proofs[0])
	assert.deepEqual(input.res,before)
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.signals[0].source,'pen-flag-shared-end')
	cases++
}
console.log({cases})
