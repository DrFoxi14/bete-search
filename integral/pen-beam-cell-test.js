'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-beam-cell')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const outside of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const j=node(18,18),tip=node(18,outside?10:24)
	const a=node(7,18),b=node(31,18),c=node(7,32),d=node(31,32)
	add(j,tip,0)
	add(a,j,1)
	add(j,b,1)
	add(a,c,2)
	add(b,d,3)
	add(c,d,4)
	add(j,node(18,5),0)
	nodes[j].through=[[0,6],[1,2]]
	const lines=Array.from({length:5},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const stems=[{id:0,staff:0,lineIds:[0],beams:[0],heads:[0],beamCount:2,alternatives:[{beamCount:1}],freePoint:[nodes[tip].x,nodes[tip].y]},
		...[1,2].map(id=>({id,staff:0,lineIds:[id+1],heads:[id],beams:[0,1]}))]
	const relations={stems,beams:[{id:0,stems:[0,1,2]},{id:1,lineIds:[4],stems:[1,2]}],signals:[],links:{beamStem:[]},
		staves:[{id:0,rows:[{lineIds:[1]}]}]}
	const input={res:{graph:{nodes,edges},lines},relations}
	if(broken)im.v.fill(0)
	const ps=candidates(input,im)
	assert.equal(ps.length,broken||outside?0:1)
	if(ps.length){
		apply(input,ps[0])
		assert.equal(relations.beams[1].optionalRung,0)
		assert.deepEqual(stems[0].beams,[0,1])
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
