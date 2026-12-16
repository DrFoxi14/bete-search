'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-beam-rungs')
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
	const coords=[[20,8],[20,18],[20,30],[8,18],[8,30],[32,18],[32,30]].map(point)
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
	add(1,2,1)
	add(3,1,2)
	add(1,5,2)
	add(4,2,3)
	add(2,6,3)
	add(3,4,4)
	add(5,6,5)
	nodes[1].through=[[2,3]]
	nodes[2].through=[[4,5]]
	const stems=[0,4,5].map((k,id)=>({id,lineIds:[k],beams:id?[0,1]:[0],heads:[id],freePoint:coords[1],beamCount:id?2:1,alternatives:[]}))
	const input={res:{graph:{nodes,edges},lines},relations:{stems,staves:[],barlines:[],
		heads:stems.map(s=>({id:s.id,duration:0.5})),links:{beamStem:[]},signals:[],
		beams:[{id:0,stems:[0,1,2],lineIds:[2]},{id:1,stems:[1,2],lineIds:[3]}]}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert.equal(ps[0].cells.length,2)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.deepEqual(copy.relations.beams[1].stems,[1,2,0])
	assert.deepEqual(im.v,original)
	nodes[2].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[2].through=[[4,5]]
	for(const e of edges){
		const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
		im.v[y*size+x]=0
		assert.deepEqual(candidates(input,im),[])
		im.v.set(original)
	}
	im.v.fill(1)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({rungs:cases})
