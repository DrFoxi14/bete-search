'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-eye')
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
	const coords=[[12,6],[12,26],[8,33],[24,26],[30,15],[3,26],[40,26],[18,15],[40,15]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],degree:0,masses:[],through:[]}))
	const edges=[],lines=[]
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],...(k===2?[point([18,30])]:[]),coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	add(0,1,0)
	add(1,2,1)
	add(1,3,1)
	add(1,3,2)
	add(3,4,1)
	add(5,1,3)
	add(3,6,4)
	add(7,4,5)
	add(4,8,5)
	nodes[1].through=[[1,2]]
	nodes[3].through=[[2,4]]
	nodes[4].through=[[7,8]]
	const u={kind:'trăsătură',id:0,edges:[1,2,4],stemContacts:[{stem:0,at:'liber'}],
		touches:{stems:[0],heads:[],beams:[],barlines:[],strokes:[0]}}
	const input={res:{graph:{nodes,edges},lines},relations:{
		stems:[{id:0,staff:0,heads:[0],freePoint:coords[1],headPoint:coords[0],lineIds:[0],beams:[]}],
		staves:[{id:0,rows:[{lineIds:[3,4]},{lineIds:[5]}]}],heads:[{id:0,duration:1}],barlines:[],beams:[],signals:[],unexplained:[u]}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	for(const id of [1,3,4]){
		const through=nodes[id].through
		nodes[id].through=[]
		assert.deepEqual(candidates(input,im),[])
		nodes[id].through=through
	}
	input.relations.staves[0].rows=[{lineIds:[3,4,5]}]
	assert.deepEqual(candidates(input,im),[])
	input.relations.staves[0].rows=[{lineIds:[3,4]},{lineIds:[5]}]
	im.v.fill(1)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({eyes:cases})
