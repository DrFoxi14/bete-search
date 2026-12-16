'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-chain')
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
	const coords=[[10,30],[10,10],[13,10],[22,20],[28,29],[5,20],[36,20]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],masses:[1,2].includes(id)?[0]:[],through:[]}))
	nodes[3].through=[[3,4]]
	const edges=[],lines=[]
	for(const [a,b,k] of [[0,1,0],[2,3,1],[3,4,1],[5,3,2],[3,6,2]]){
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
	const items=[{kind:'masă',id:0},{kind:'trăsătură',id:0}]
	const signal={kind:'steag-ambiguu',flags:2,stems:[0],items}
	const input={res:{lines,graph:{edges,nodes,masses:[{id:0,nodes:[1,2],runs}]}},relations:{
		signals:[signal],staves:[{id:0,rows:[{lineIds:[2]}]}],unexplained:[{...items[1],edges:[1,2]}],
		stems:[{id:0,staff:0,lineIds:[0],freePoint:coords[1],beams:[]}]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	nodes[3].through=[[1,3],[2,4]]
	assert.deepEqual(candidates(input,im),[])
	nodes[3].through=[[3,4]]
	nodes[4].masses=[1]
	assert.deepEqual(candidates(input,im),[])
	nodes[4].masses=[]
	apply(input,proofs[0])
	assert.equal(signal.flags,1)
	assert.equal(signal.priorLevel,2)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
