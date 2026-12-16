'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-bend')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const tail of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const j=node(16,12),bend=node(23,9),v=node(15,22),tip=node(17,30)
	add(j,v,0)
	add(v,tip,0)
	add(j,bend,1)
	add(bend,node(32,12),1)
	add(j,node(5,12),1)
	add(v,node(5,22),2)
	add(v,node(32,22),2)
	if(tail)add(j,node(16,8),0)
	if(!broken)nodes[v].through=[[0,1]]
	const lines=[0,1,2].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const stems=[{id:0,staff:0,lineIds:[0],beams:[0],heads:[],headPoint:point([16,12])},{id:1,heads:[0],beams:[0]}]
	const relations={stems,heads:[{id:0,stems:[1]}],beams:[{id:0,stems:[0,1]}],signals:[],links:{headStem:[]},
		staves:[{id:0,rows:[1,2].map(i=>({lineIds:[i]}))}]}
	const input={res:{graph:{nodes,edges},lines},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,broken?0:1)
	if(!broken){
		stems[1].beams=[]
		assert.deepEqual(candidates(input,im),[])
		stems[1].beams=[0]
		apply(input,ps[0])
		assert.deepEqual(stems[0].heads,[1])
		assert.deepEqual(relations.heads[1].stems,[0])
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
