'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-gap-turn')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const mark of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const a=node(15,14),b=node(20,19),c=node(25,24),d=node(26,28)
	const relations={heads:[],stems:[],beams:[],barlines:[],symbols:[],unexplained:[],signals:[],
		beamGroups:[],links:{headStem:[],beamStem:[]},staves:[{id:0,rows:[{lineIds:[3]},{lineIds:[4]}]}]}
	if(mark){
		add(a,b,0)
		add(b,c,1)
		add(c,d,2)
		add(b,node(9,21),1)
		add(c,node(32,23),1)
		relations.beams.push({id:0,lineIds:[1],stems:[0,1]})
		relations.beamGroups.push([0,1])
		for(const [id,tip,end] of [[0,a,b],[1,d,c]]){
			const xy=i=>[nodes[i].x,nodes[i].y]
			relations.stems.push({id,staff:0,heads:[id],beams:[0],freePoint:xy(end),headPoint:xy(tip)})
			relations.heads.push({id,stems:[id]})
			relations.signals.push({kind:'portativ-ambiguu',staves:[0,1],stems:[id]})
			relations.links.headStem.push({stemId:id,headId:id})
			relations.links.beamStem.push({stemId:id,beamId:0})
		}
	}else{
		add(a,b,0)
		edges[add(b,c,0)].lineIds.push(1)
		add(c,d,1)
		const end=node(16,28)
		add(d,end,1)
		add(end,node(8,28),3)
		add(d,node(32,28),3)
		nodes[d].through=[[2,3]]
		relations.unexplained.push({id:0,kind:'trăsătură',edges:[0,1,2]})
	}
	const lines=[0,1,2,3].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const input={res:{graph:{nodes,edges},lines},relations}
	const [proof]=candidates(input,im)
	assert.equal(proof.kind,mark?'mark':'turn')
	const v=im.v.slice()
	v[nodes[b].x+size*nodes[b].y]=0
	assert.deepEqual(candidates(input,{...im,v}),[])
	apply(input,proof)
	assert.deepEqual(candidates(input,im),[])
	assert.equal(relations.stems.length,mark?0:1)
	assert.equal(relations.links.headStem.length,mark?0:1)
	if(mark)assert.equal(relations.signals.at(-1).prior.heads.length,2)
	cases++
}
console.log({cases})
