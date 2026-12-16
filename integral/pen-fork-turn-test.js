'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-fork-turn')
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
	const tip=node(18,6),a=node(17,10),b=node(18,15),j=node(18,24)
	const c=node(27,15),m=node(23,18),v=node(12,24)
	nodes[m].masses=[0]
	add(tip,a,0)
	add(a,b,0)
	add(b,j,0)
	add(a,c,1)
	add(b,m,2)
	add(j,v,3)
	add(v,node(10,21),3)
	add(node(5,15),b,4)
	add(c,node(35,15),4)
	add(j,node(35,24),5)
	const back=node(5,24)
	add(back,v,5)
	add(back,node(3,25),5)
	nodes[a].through=[[0,1]]
	if(!broken)nodes[b].through=[[1,2]]
	nodes[v].through=[[5,6]]
	const lines=Array.from({length:6},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const unexplained=[[0,1,2],[3],[4],[5,6]].map((edges,id)=>({id,edges,staves:[0],kind:'trăsătură',touches:{rows:[0,1]}}))
	const relations={frame:{d:[[1,0],[0,1],[-1,0],[0,-1]][turn]},unexplained,staves:[{id:0,rows:[4,5].map(i=>({lineIds:[i]}))}],
		heads:[],stems:[],symbols:[],signals:[],links:{headStem:[]}}
	const input={res:{lines,graph:{nodes,edges,masses:[{nodes:[m],holes:0}]}},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,broken?0:1)
	if(!broken){
		apply(input,ps[0])
		assert.deepEqual(relations.heads[0].stems,[0])
		assert.deepEqual(relations.stems[0].heads,[0])
		assert.deepEqual(relations.signals.map(t=>t.flags),[1,2])
		assert.equal(ps[0].arc,undefined)
	}
	cases++
}
console.log({cases})
