'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-cell')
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
	const coords=[[10,30],[10,10],[13,10],[22,20],[5,30],[36,20],[10,36]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],masses:[1,2].includes(id)?[0]:[],through:[]}))
	nodes[3].through=[[2,4]]
	nodes[0].through=[[2,3],[0,5]]
	const edges=[],lines=[]
	for(const [a,b,k] of [[0,1,0],[2,3,1],[0,3,2],[4,0,2],[3,5,2],[0,6,0]]){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	const runs=[10,11,12,13].map(i=>{
		const [x,y]=point([i,10])
		im.v[y*size+x]=1
		return [y,x,x]
	})
	const mass={id:0,nodes:[1,2],runs,through:[]}
	const input={res:{lines,graph:{edges,nodes,masses:[mass]}},relations:{
		signals:[],beams:[],barlines:[],staves:[{id:0,rows:[{lineIds:[2]}]}],unexplained:[{kind:'trăsătură',id:0,edges:[1]}],
		heads:[{id:0,hollow:false,stems:[0],duration:1}],stems:[{id:0,heads:[0],staff:0,lineIds:[0],freePoint:coords[1],beams:[]}]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	nodes[3].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[3].through=[[2,4]]
	mass.nodes.push(5)
	assert.deepEqual(candidates(input,im),[])
	mass.nodes.pop()
	apply(input,proofs[0])
	assert.equal(input.relations.signals[0].flags,1)
	assert.equal(input.relations.heads[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
