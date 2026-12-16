'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-stack')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const known of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const tip=node(24,10),end=node(24,30),rows=[]
	let prev=tip
	for(const [i,y] of [15,22].entries()){
		const j=node(24,y),v=node(18,y)
		add(prev,j,0)
		add(j,node(32,y),i+1)
		add(j,v,i+3)
		add(v,node(10,y),i+1)
		add(v,node(16,y+2),i+3)
		rows.push({lineIds:[i+1]})
		prev=j
	}
	add(prev,end,0)
	const center=node(18,30)
	add(end,center,5)
	add(center,node(15,28),5)
	add(center,node(14,32),5)
	const lines=[0,1,2,3,4,5].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const res={graph:{nodes,edges},lines}
	const relations={frame:{d:[1,0]},staves:[{id:0,rows}],heads:[],stems:[],beams:[],barlines:[],signals:[],links:{headStem:[]}}
	for(let i=0;i<turn;i++){
		const [x,y]=relations.frame.d
		relations.frame.d=[-y,x]
	}
	if(known){
		relations.stems.push({id:0,lineIds:[0],beams:[],staff:0,heads:[0],headPoint:point([24,30])})
		relations.heads.push({id:0,stems:[0]})
		relations.links.headStem.push({stemId:0,headId:0})
	}
	const input={res,relations},get=()=>candidates(input,im)
	const [p]=get()
	assert.equal(p.heads.length,known?2:3)
	rows.reverse()
	assert.deepEqual(get(),[])
	rows.reverse()
	apply(input,p)
	assert.equal(relations.heads.length,3)
	assert.equal(relations.links.headStem.length,3)
	assert.deepEqual(get(),[])
	cases++
}
console.log({cases})
