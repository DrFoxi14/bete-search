'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-head-junction')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const reverse of [false,true])for(const shared of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const a=node(18,12),z=node(18,25)
	const l=add(node(7,25),z,1),b=add(z,node(32,25),1)
	edges[l].lineIds.push(0)
	if(shared)edges[b].lineIds.push(0)
	nodes[z].through.push(reverse?[b,l]:[l,b])
	const shaft=add(a,z,0)
	const xy=i=>[nodes[i].x,nodes[i].y]
	const s={id:0,staff:0,lineIds:[0],heads:[0],headPoint:xy(z),freePoint:xy(a)}
	const [x,y]=point([20,30])
	const r={signals:[{kind:'cap-prin-gol',heads:[0],stems:[0]}],staves:[{id:0,rows:[{lineIds:[1]}]}],
		heads:[{id:0,staff:0,stems:[0],x,y,pos:1,duration:1}],stems:[s],barlines:[],frame:{d:[1,0]},
		links:{headStem:[{headId:0,stemId:0}],accidentalHead:[]}}
	const input={res:{lines:[],graph:{nodes,edges}},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,shared?1:0)
	cases++
	if(!shared)continue
	const [i,j]=edges[shaft].points[3]
	im.v[Math.round(j)*size+Math.round(i)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(j)*size+Math.round(i)]=1
	r.links.accidentalHead.push({head:0})
	assert.equal(candidates(input,im).length,0)
	r.links.accidentalHead.pop()
	const prior=structuredClone(input)
	apply(input,proofs[0])
	assert.deepEqual(input.res,prior.res)
	assert.deepEqual(r.signals[0].prior.head,prior.relations.heads[0])
	assert.deepEqual([r.heads[0].x,r.heads[0].y],xy(z))
	assert.equal(r.heads[0].pos,null)
	assert.equal(r.heads[0].duration,null)
}
console.log({cases})
