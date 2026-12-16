'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-tail')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const coords=[[12,34],[12,21],[14,9],[26,12],[29,21],[4,21],[39,21],[31,29]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],degree:0,masses:[],through:[]}))
	const edges=[],lines=[]
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	add(0,1,0)
	add(1,2,0)
	add(2,3,1)
	add(3,4,1)
	add(4,7,1)
	add(5,1,2)
	add(1,4,2)
	add(4,6,2)
	nodes[1].through=[[0,1],[5,6]]
	nodes[4].through=[[3,4],[6,7]]
	const u={kind:'trăsătură',id:0,edges:[2,3,4],stemContacts:[{stem:0,at:'liber'}],
		touches:{stems:[0],heads:[],beams:[],barlines:[],strokes:[0]}}
	const input={res:{graph:{nodes,edges},lines},relations:{
		stems:[{id:0,heads:[0],freePoint:coords[2],headPoint:coords[0],lineIds:[0],beams:[]}],
		staves:[{rows:[{lineIds:[2]}]}],heads:[{id:0,duration:1}],barlines:[],beams:[],signals:[],unexplained:[u]}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert.deepEqual(ps[0].edges,[0,1,2,3,4])
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	for(const id of [1,4]){
		const through=nodes[id].through
		nodes[id].through=[]
		assert.deepEqual(candidates(input,im),[])
		nodes[id].through=through
	}
	u.touches.strokes.push(1)
	input.relations.unexplained.push({...u,id:1,touches:{...u.touches,stems:[0,1]}})
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({tails:cases})
