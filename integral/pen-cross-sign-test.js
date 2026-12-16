'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-cross-sign')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const j=node(24,18),x=node(15,17),w=node(16,21),u=node(14,12),d=node(15,25)
	const v=node(24,26),k=node(25,12),z=node(10,26),end=node(23,31)
	const shaft=add(j,v,0),tail=add(v,end,0)
	nodes[v].through=[[shaft,tail]]
	add(k,node(25,8),0)
	add(k,node(33,12),1)
	const left=node(7,12)
	add(u,left,1)
	add(left,node(4,12),1)
	add(v,node(33,26),2)
	add(z,node(5,26),2)
	const bar=add(j,w,3),outer=add(j,node(30,18),3)
	add(j,x,4)
	if(!broken)add(x,w,4)
	add(x,u,5)
	add(u,node(14,8),5)
	const down=add(w,d,5),foot=add(d,node(14,29),5)
	nodes[d].through=[[down,foot]]
	add(d,z,6)
	const lines=Array.from({length:7},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const mass={id:0,x:nodes[k].x,y:nodes[k].y,nodes:[k,j],holes:0,through:[[bar,outer]]}
	nodes[k].masses=nodes[j].masses=[0]
	let axis=[1,0]
	for(let i=0;i<turn;i++)axis=[-axis[1],axis[0]]
	const res={graph:{nodes,edges,masses:[mass]},lines}
	const relations={frame:{d:axis},staves:[{id:0,rows:[{lineIds:[1]},{lineIds:[2]}]}],signals:[],symbols:[],unexplained:[],
		heads:[{id:0,x:mass.x,y:mass.y,stems:[0]}],links:{headStem:[{headId:0,stemId:0}]},
		stems:[{id:0,staff:0,lineIds:[0],beams:[],heads:[0],headPoint:point([24,18]),freePoint:point([23,31])}]}
	const input={res,relations},proofs=candidates(input,im)
	assert.equal(proofs.length,broken?0:1)
	if(!broken){
		apply(input,proofs[0])
		assert.equal(relations.signals[0].prior.heads.length,1)
		assert.equal(relations.links.headStem.length,0)
		assert.equal(relations.symbols[0].kind,'becar-sau-diez')
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
