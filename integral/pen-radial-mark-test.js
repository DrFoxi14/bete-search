'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-radial-mark')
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
	const a=node(18,18),b=node(18,22),c=node(16,20),d=node(20,20),e=node(19,21)
	const shaft=[add(node(18,12),a,0),add(b,node(18,27),0)]
	const inside=add(c,d,1),tip=node(24,22),ray=add(e,tip,2)
	if(attached)add(tip,node(30,26),3)
	const mass={id:0,x:nodes[a].x,y:nodes[a].y,nodes:[a,b,c,d,e],holes:0,through:[shaft]}
	for(const j of mass.nodes)nodes[j].masses=[0]
	const lines=[0,1,2,3].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const res={graph:{nodes,edges,masses:[mass]},lines}
	const relations={heads:[{id:0,x:mass.x,y:mass.y,stems:[0]}],stems:[{id:0,lineIds:[0],beams:[],heads:[0]}],
		links:{headStem:[{headId:0,stemId:0}],accidentalHead:[]},signals:[],
		unexplained:[inside,ray].map(id=>({id,class:'linie-suplimentară',edges:[id],ledgerHeads:[0],touches:{heads:[0]}}))}
	const input={res,relations},get=()=>candidates(input,im)
	const proposals=get()
	assert.equal(proposals.length,attached?0:1)
	if(!attached){
		relations.unexplained[0].ledgerHeads.push(1)
		assert.deepEqual(get(),[])
		relations.unexplained[0].ledgerHeads.pop()
		apply(input,proposals[0])
		assert.deepEqual(relations.heads,[])
		assert.equal(relations.signals[0].prior.strokes.length,2)
		assert(relations.unexplained.every(t=>!t.class&&!t.ledgerHeads))
	}
	cases++
}
console.log({cases})
