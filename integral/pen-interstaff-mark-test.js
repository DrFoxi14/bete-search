'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-interstaff-mark')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const attached of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const a=node(10,14),b=node(30,14),u=node(20,14),v=node(20,20)
	add(a,u,0)
	add(u,b,0)
	add(a,node(10,10),1)
	add(b,node(30,10),2)
	add(attached?u:node(20,17),v,3)
	for(const dx of [-5,5]){
		const x=node(20+dx,21),y=node(20+dx,25)
		add(v,x,4)
		add(x,y,4)
		add(y,v,4)
	}
	const lines=[0,1,2,3,4].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const res={graph:{nodes,edges},lines}
	const stems=[0,1,2].map(id=>({id,staff:id===2?1:0,heads:[id],beams:[0],lineIds:[id+1]}))
	const heads=stems.map(({id})=>({id,stems:[id],hollow:id===2}))
	const relations={stems,heads,beams:[{id:0,stems:[0,1,2],lineIds:[0]}],beamGroups:[[0,1,2]],
		signals:[{kind:'contradicție-umplere',heads:[2],stems:[2]}],
		links:{accidentalHead:[],headStem:stems.map(s=>({headId:s.id,stemId:s.id})),beamStem:stems.map(s=>({beamId:0,stemId:s.id}))}}
	const input={res,relations},get=()=>candidates(input,im)
	const proofs=get()
	assert.equal(proofs.length,attached?0:1)
	if(!attached){
		stems[2].staff=0
		assert.deepEqual(get(),[])
		stems[2].staff=1
		apply(input,proofs[0])
		assert.deepEqual(relations.beamGroups,[[0,1]])
		assert.deepEqual(relations.signals[0].prior.beam.stems,[0,1,2])
		assert.deepEqual(get(),[])
	}
	cases++
}
console.log({cases})
