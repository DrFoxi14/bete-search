'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-bridge-rest')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const a=node(15,18),b=node(26,18),l=node(7,18),r=node(33,18)
	add(l,a,0)
	add(b,r,0)
	const path=[add(node(13,22),a,1),add(a,b,1),add(b,node(28,22),1)]
	nodes[a].through=[path.slice(0,2)]
	nodes[b].through=[path.slice(1)]
	const lines=[0,1].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const res={graph:{nodes,edges},lines}
	let d=reverse?[-1,0]:[1,0]
	for(let i=0;i<turn;i++)d=[-d[1],d[0]]
	const rows=[[],[0],[],[],[]].map(lineIds=>({lineIds}))
	const barlines=[l,r].map((j,id)=>({id,U:d[0]*nodes[j].x+d[1]*nodes[j].y,staves:[0]}))
	const t={kind:'trăsătură',id:0,edges:path,touches:{rows:[[0,1]]}}
	const relations={frame:{d},staves:[{id:0,rows}],barlines,signals:[],symbols:[],unexplained:[t]}
	const input={res,relations},get=()=>candidates(input,im)
	const [mark]=get()
	assert.deepEqual(mark.bars,reverse?[1,0]:[0,1])
	t.touches.heads=[1]
	assert.deepEqual(get(),[])
	t.touches.heads=[]
	nodes[b].through=[]
	assert.deepEqual(get(),[])
	nodes[b].through=[path.slice(1)]
	apply(input,{mark})
	assert.equal(relations.symbols[0].duration,null)
	assert.deepEqual(get(),[])
	cases++
}
console.log({cases})
