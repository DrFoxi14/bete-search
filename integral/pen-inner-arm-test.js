'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-inner-arm')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const ring of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const coords=[[9,21],[9,15],[9,8],[18,15],[24,21],[32,21],[3,21]].map(point)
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
	add(2,1,0)
	add(1,0,0)
	nodes[1].through=[[0,1]]
	add(1,3,1)
	add(0,4,2)
	if(ring){
		add(3,4,2)
		nodes[4].through=[[3,4]]
	}else add(0,6,2)
	add(4,5,3)
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn]
	const stems=[0,5].map((n,id)=>({id,heads:[id],freePoint:coords[n],lineIds:[id?3:0],beams:[0],beamCount:1,alternatives:[]}))
	const input={res:{graph:{nodes,edges},lines},relations:{frame:{d},stems,staves:[],barlines:[],symbols:[],
		heads:stems.map(s=>({id:s.id,duration:0.5})),links:{beamStem:[]},signals:[],
		beams:[{id:0,stems:[0,1],lineId:2,lineIds:ring?[2,3,1]:[2,3]}]}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert.equal(!!ps[0].paper,ring)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.deepEqual(copy.relations.beams.map(t=>t.stems),[[0,1],[0]])
	assert.deepEqual(im.v,original)
	nodes[1].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[1].through=[[0,1]]
	const [x,y]=edges[2].points[Math.floor(edges[2].points.length/2)]
	im.v[Math.round(y)*size+Math.round(x)]=0
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({innerArms:cases})
