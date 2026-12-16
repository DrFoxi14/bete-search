'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-joint')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const double of [false,true])for(const shared of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const base=node(16,30),inside=node(16,21),tip=node(16,10),root=node(17,10),end=node(24,18)
	add(base,inside,0)
	add(inside,tip,0)
	const arm=add(root,end,shared?0:1)
	const xy=v=>[nodes[v].x,nodes[v].y]
	const mass={id:0,nodes:[tip,root],runs:[tip,root].map(i=>[nodes[i].y,nodes[i].x,nodes[i].x])}
	const stem=(id,a,b)=>({id,staff:0,lineIds:[shared?0:id],heads:[id],beams:[],headPoint:xy(a),freePoint:xy(b)})
	const r={signals:[],beams:[],beamGroups:[],symbols:[],unexplained:[],stems:[stem(0,base,tip),stem(1,root,end)],
		heads:[0,1].map(id=>({id,staff:0,stems:[id],duration:1})),links:{headStem:[0,1].map(id=>({headId:id,stemId:id}))}}
	if(double){
		const e=add(inside,node(21,24),2)
		r.unexplained.push({kind:'trăsătură',id:0,edges:[e]})
		r.signals.push({kind:'steag-ambiguu',flags:1,items:[{kind:'trăsătură',id:0}],heads:[0],stems:[0]})
	}
	const input={res:{lines:[],graph:{nodes,edges,masses:[mass]}},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,shared?0:1)
	cases++
	if(shared)continue
	const [x,y]=edges[arm].points[2]
	im.v[Math.round(y)*size+Math.round(x)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(y)*size+Math.round(x)]=1
	r.heads[1].stems.push(0)
	assert.equal(candidates(input,im).length,0)
	r.heads[1].stems.pop()
	r.stems[1].beams.push(0)
	assert.equal(candidates(input,im).length,0)
	r.stems[1].beams.pop()
	apply(input,proofs[0])
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.heads.length,1)
	assert.equal(r.signals.at(-1).prior.heads[0].id,1)
	assert.deepEqual(r.signals.map(t=>t.flags),double?[2,1]:[1])
}
console.log({cases})
