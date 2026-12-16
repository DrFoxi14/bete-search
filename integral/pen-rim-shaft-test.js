'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rim-shaft')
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
	const coords=[[24,8],[24,22],[24,25],[24,28],[16,18],[10,25],[16,32],[35,25]].map(point)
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
	add(1,4,1)
	add(4,5,1)
	add(5,6,2)
	add(6,3,2)
	add(5,2,3)
	add(2,7,3)
	const runs=[]
	for(const id of [1,2,3])nodes[id].masses=[0]
	for(let j=22;j<=28;j++){
		const [x,y]=point([24,j])
		im.v[y*size+x]=1
		runs.push([y,x,x])
	}
	const masses=[{id:0,nodes:[1,2,3],runs}]
	const faces=[21,29].map((level,i)=>{
		const [x,y]=point([17,level])
		return {id:i,runs:[[y,x,x]],boundary:{edges:i?[3,4,5,6]:[1,2,5],masses:[0]}}
	})
	const input={res:{graph:{nodes,edges,faces,masses},lines},relations:{
		staves:[{rows:[{lineIds:[3]}]}],signals:[],beams:[],barlines:[],symbols:[],
		heads:[{id:0,hollow:false,stems:[0,1],duration:1}],stems:[
			{id:0,lineIds:[0],headPoint:coords[1],freePoint:coords[0],heads:[0],beams:[]},
			{id:1,lineIds:[2],headPoint:coords[3],freePoint:coords[5],heads:[0],beams:[]}],
		links:{headStem:[{headId:0,stemId:0},{headId:0,stemId:1}]}}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.deepEqual(copy.relations.heads[0].stems,[0])
	assert.deepEqual(copy.relations.signals[0].prior.stems,[input.relations.stems[1]])
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	input.relations.stems[1].freePoint=coords[0]
	assert.deepEqual(candidates(input,im),[])
	input.relations.stems[1].freePoint=coords[5]
	im.v.fill(1)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({rimShafts:cases})
