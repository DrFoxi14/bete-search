'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-ring-dot')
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
	const coords=[[9,22],[16,16],[22,22],[16,28],[9,36],[30,22],[36,19],[36,25]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],masses:[],through:[]}))
	const edges=[],lines=[]
	for(const [a,b,k] of [[0,1,0],[1,2,1],[2,3,2],[3,0,3],[0,4,4],[2,5,1],[5,6,1],[5,7,1]]){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	const [x,y]=point([16,22]),faces=[{id:0,runs:[[y,x,x]],boundary:{edges:[0,1,2,3,5],masses:[]}}]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const rows=[6,36].map(k=>({a:turn===1||turn===2?k-47:k,b:0,lineIds:[]}))
	const input={res:{graph:{nodes,edges,faces,masses:[]},lines},relations:{
		frame:{d,n},staves:[{id:0,rows}],barlines:[],signals:[],
		heads:[{id:0,staff:0,x,y,faces:[0],hollow:true,stems:[0],duration:2}],
		stems:[{id:0,heads:[0],lineIds:[4],headPoint:coords[0],beams:[]}]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	assert.equal(proofs[0].kind,'ramură')
	const r=input.relations
	r.barlines.push({staves:[0],U:d[0]*coords[2][0]+d[1]*coords[2][1]})
	assert.deepEqual(candidates(input,im),[])
	r.barlines.pop()
	apply(input,proofs[0])
	assert.equal(r.heads[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
