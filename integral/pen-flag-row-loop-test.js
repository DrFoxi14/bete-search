'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-row-loop')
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
	const coords=[[9,32],[12,10],[14,20],[21,30],[28,20],[32,11],[4,20],[37,20]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,degree:0,pixels:[[x,y]],masses:[],through:[]}))
	const edges=[]
	for(const [a,b,k] of [[0,1,0],[1,2,1],[2,3,1],[3,4,2],[4,5,2],[6,2,3],[2,4,3],[4,7,3]]){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		nodes[a].degree++
		nodes[b].degree++
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
	}
	nodes[2].through=[[5,6],[1,2]]
	nodes[4].through=[[6,7],[3,4]]
	const [x,y]=point([21,24])
	const face={id:0,runs:[[y,x,x]],boundary:{edges:[2,3,6],masses:[]}}
	const input={res:{lines:[],graph:{nodes,edges,faces:[face]}},relations:{
		signals:[],staves:[{id:0,rows:[{lineIds:[3]}]}],
		unexplained:[[1,2],[3,4]].map((edges,id)=>({kind:'trăsătură',id,edges})),
		heads:[{id:0,hollow:false,stems:[0],duration:1}],stems:[{id:0,heads:[0],staff:0,lineIds:[0],freePoint:coords[1],beams:[]}]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const crossing=nodes[2].through
	nodes[2].through=[[1,5],[2,6]]
	assert.deepEqual(candidates(input,im),[])
	nodes[2].through=crossing
	face.boundary.edges.pop()
	assert.deepEqual(candidates(input,im),[])
	face.boundary.edges.push(6)
	apply(input,proofs[0])
	assert.equal(input.relations.heads[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
