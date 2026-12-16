'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-dot')
let cases=0
for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const size=48,im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=(x,y)=>{
		y+=lean*(x-20)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return {x,y}
	}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const proj=([a,b],p)=>a*p.x+b*p.y
	const origin=point(20,20)
	const row={a:proj(n,origin)-lean*proj(d,origin),b:lean,lineIds:[0]}
	const nodes=[9,26,30,35].map((x,id)=>({...point(x,20),id}))
	const edges=[0,2].map((a,id)=>({a,b:a+1,id,lineIds:[0],points:[nodes[a],nodes[a+1]].map(p=>[p.x,p.y])}))
	const m={...point(28,18),nodes:[1,2],id:0,holes:0,through:[[0,1]],runs:[]}
	for(let i=18;i<=20;i++){
		const {x,y}=point(28,i)
		m.runs.push([y,x,x])
		im.v[y*size+x]=1
	}
	const tip=point(19,16)
	const input={res:{lines:[],graph:{nodes,edges,masses:[m]}},relations:{
		frame:{d,n},staves:[{id:0,rows:[row]}],barlines:[],signals:[{kind:'steag-ambiguu',stems:[0],heads:[0]}],
		heads:[{id:0,...point(14,24),staff:0,stems:[0]}],stems:[{id:0,staff:0,heads:[0],headPoint:[tip.x,tip.y]}]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const old=nodes[0]
	nodes[0]=point(22,20)
	assert.deepEqual(candidates(input,im),[])
	nodes[0]=old
	m.through=[]
	assert.deepEqual(candidates(input,im),[])
	m.through=[[0,1]]
	apply(input,proofs[0])
	assert.deepEqual(candidates(input,im),[])
	assert.equal(input.relations.heads[0].duration,null)
	cases++
}
console.log({cases})
