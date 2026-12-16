'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-open-arm')
const {sampled}=require('./anchor-cycle')
const {examine}=require('./pen-open')
let cases=0
for(const reverse of [false,true])for(const split of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[]
	function node(x,y){
		x+=lean*Math.floor(y/4)
		for(let i=0;i<turn;i++)[x,y]=[63-y,x]
		nodes.push({id:nodes.length,x,y,pixels:[[x,y]],masses:[]})
		return nodes.length-1
	}
	function add(a,b,line){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		edges.push(e)
		return e.id
	}
	const tip=node(24,16),base=node(24,42),fork=node(14,16),peer=node(14,24),end=node(40,34)
	add(base,tip,0)
	const carrier=[add(tip,fork,1),add(fork,peer,1),add(fork,node(13,9),1)]
	const part=node(32,20),arm=split?[add(tip,part,2),add(part,end,2)]:[add(tip,end,2)]
	const tips=[tip,peer,node(50,14)],anchors=[0,1,2]
	const proof={beam:1,tips,edges:carrier,anchors,...examine(carrier.map(i=>edges[i]),tips,anchors)}
	const s={id:0,staff:0,lineIds:[0],beams:[],heads:[0],freePoint:[nodes[tip].x,nodes[tip].y]}
	const h={id:0,staff:0,stems:[0],hollow:false,duration:1}
	const u={kind:'trăsătură',id:1,edges:arm,touches:{heads:[],stems:[0],beams:[],barlines:[],rows:[]}}
	const r={signals:[{source:'pen-open',proof}],heads:[h],stems:[s],symbols:[],unexplained:[u],links:{headStem:[{headId:0,stemId:0}]}}
	const input={relations:r,res:{lines:[],graph:{nodes,edges}}}
	const found=candidates(input,im)
	assert.equal(found.length,1)
	assert.deepEqual(found[0].arm.edges,arm)
	const absent=()=>assert.deepEqual(candidates(input,im),[])
	const e=edges[arm.at(-1)],pt=e.points[Math.floor(e.points.length/2)]
	const k=Math.round(pt[0])+64*Math.round(pt[1])
	im.v[k]=0
	absent()
	im.v[k]=255
	u.touches.stems.push(1)
	absent()
	u.touches.stems.pop()
	e.lineIds=[1]
	absent()
	e.lineIds=[2]
	add(end,node(43,38),3)
	absent()
	edges.pop()
	add(tip,node(36,12),3)
	absent()
	edges.pop()
	assert.deepEqual(candidates(input,im),found)
	apply(input,found[0])
	absent()
	assert.equal(h.duration,null)
	assert.equal(r.signals[0].proof,proof)
	assert.deepEqual(r.signals[1].readings,['fără steag','1 steag'])
	cases++
}
console.log({cases})
