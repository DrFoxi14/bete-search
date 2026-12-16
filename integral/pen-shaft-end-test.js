'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-shaft-end')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const append of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const start=node(18,12),root=append?start:node(18,15)
	const a=node(18,19),b=node(18,24),tip=node(18,29)
	const cross=(j,y,line)=>[add(node(10,y),j,line),add(j,node(26,y),line)]
	add(root,node(25,11),1)
	const first=add(root,a,0),second=add(a,b,0),last=add(b,tip,0)
	const tail=add(tip,node(22,33),5)
	const mass={id:0,nodes:[],through:[],x:point([18,9])[0],y:point([18,9])[1]}
	if(append){
		nodes[a].masses=[0]
		Object.assign(mass,{nodes:[a],x:nodes[a].x,y:nodes[a].y,through:[[first,second],cross(a,19,3)]})
	}else{
		nodes[start].through=[cross(start,12,2)]
		nodes[root].through=[[add(start,root,0),first]]
		nodes[a].through=[[first,second],cross(a,19,3)]
	}
	nodes[b].through=[[second,last],cross(b,24,4)]
	const lines=[0,1,2,3,4,5].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const res={graph:{nodes,edges,masses:[mass]},lines}
	const stem={id:0,lineIds:[0],beams:[0],staff:0,heads:[0],headPoint:point([18,12]),freePoint:point([18,29])}
	const relations={stems:[stem],heads:[{id:0,x:mass.x,y:mass.y,stems:[0]}],
		links:{headStem:[{stemId:0,headId:0}],accidentalHead:[]},symbols:[],
		signals:append?[]:[{kind:'cap-prin-gol',heads:[0],stems:[0]}],
		beams:[{id:0,lineIds:[1],stems:[0,1]}],staves:[{id:0,rows:[2,3,4].map(i=>({lineIds:[i]}))}],
		unexplained:[{kind:'trăsătură',edges:[tail],touches:{heads:[],beams:[],barlines:[]}}]}
	const input={res,relations},get=()=>candidates(input,im)
	const [proof]=get()
	assert.equal(proof.append,append)
	relations.symbols.push({edges:[tail]})
	assert.deepEqual(get(),[])
	relations.symbols.pop()
	const pairs=nodes[b].through
	nodes[b].through=[]
	assert.deepEqual(get(),[])
	nodes[b].through=pairs
	apply(input,proof)
	assert.equal(stem.heads.length,append?2:1)
	assert.deepEqual(get(),[])
	cases++
}
console.log({cases})
