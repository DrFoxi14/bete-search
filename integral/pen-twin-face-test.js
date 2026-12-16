'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-twin-face')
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
	const coords=[[12,38],[12,24],[30,24],[20,12],[5,12],[38,12]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],degree:0,masses:[],through:[]}))
	const edges=[],lines=[]
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],...(k===2?[point([20,30])]:[]),coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	add(0,1,0)
	add(1,2,0)
	add(1,2,2)
	add(1,3,1)
	add(3,2,1)
	add(4,3,3)
	add(3,5,3)
	nodes[3].through=[[3,4],[5,6]]
	const faces=[18,26].map((level,i)=>{
		const [x,y]=point([20,level])
		return {id:i,runs:[[y,x,x]],boundary:{edges:i?[1,2]:[1,3,4],masses:[]}}
	})
	const input={res:{graph:{nodes,edges,faces,masses:[]},lines},relations:{
		staves:[{rows:[{lineIds:[3]}]}],signals:[],beams:[],barlines:[],symbols:[],
		heads:[{id:0,hollow:false,stems:[0],duration:1}],stems:[
			{id:0,lineIds:[0],headPoint:coords[1],freePoint:coords[0],heads:[0],beams:[]}],
		links:{headStem:[{headId:0,stemId:0}]}}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.equal(copy.relations.heads[0].alternatives[0].fill,'gol')
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	nodes[3].through=[[3,4]]
	assert.deepEqual(candidates(input,im),[])
	nodes[3].through.push([5,6])
	im.v.fill(1)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({twinFaces:cases})
