'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rest-row')
const {sampled}=require('./anchor-cycle')
const {resolve}=require('./score-system')
let cases=0
for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const size=64,im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=(x,y)=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const rows=[6,16,26,36,46].map((y,i)=>({lineIds:[i],a:turn===1||turn===2?y-size+1:y,b:0}))
	const nodes=[],edges=[],unexplained=[]
	function node(x,y,masses=[]){
		const [a,b]=point(x,y)
		nodes.push({id:nodes.length,x:a,y:b,masses,pixels:[[a,b]],through:[]})
		return nodes.at(-1).id
	}
	function add(a,b,lineIds,free=false){
		const e=sampled({id:edges.length,a,b,lineIds,points:[nodes[a],nodes[b]].map(q=>[q.x,q.y])})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		if(free)unexplained.push({kind:'trăsătură',id:e.id,edges:[e.id],touches:{}})
		return e.id
	}
	const a=node(18,16),b=node(26,16),fork=node(21,21),c=node(25,26),end=node(22,36)
	const link=add(a,b,[1,7])
	nodes[a].through=[[link,add(node(10,16),a,[1])]]
	nodes[b].through=[[link,add(b,node(40,16),[1])]]
	add(node(15,12),a,[7],true)
	add(b,fork,[8],true)
	add(fork,node(16,23),[9],true)
	add(fork,c,[10],true)
	add(c,end,[10],true)
	for(const [j,y,k] of [[c,26,2],[end,36,3]])nodes[j].through=[[add(node(12,y),j,[k]),add(j,node(39,y),[k])]]
	const l=node(4,26,[0]),z=node(9,26,[0])
	const through=[[add(node(1,26),l,[2]),add(z,node(11,26),[2])]]
	const runs=[]
	for(let x=4;x<=9;x++)for(let y=21;y<=26;y++){
		const [i,j]=point(x,y)
		im.v[j*size+i]=1
		runs.push([j,i,i])
	}
	const lobes=[5,8].map(i=>{const [x,y]=point(i,23);return {x,y}})
	const mass={id:0,nodes:[l,z],runs,through,lobes,saddles:[{a:0,b:1}]}
	unexplained.push({kind:'masă',id:0,touches:{rows:[[0,2]]}})
	const input={res:{lines:[],graph:{nodes,edges,masses:[mass]}},relations:{
		frame:{d,n},staves:[{id:0,rows}],barlines:[],signals:[],beams:[],heads:[],stems:[],symbols:[],unexplained}}
	const proposals=candidates(input,im)
	assert.deepEqual(proposals.map(p=>p.kind),['pauză-doime','pauză-pătrime'])
	mass.saddles=[]
	assert.deepEqual(candidates(input,im).map(p=>p.kind),['pauză-pătrime'])
	nodes[c].through=[]
	assert.deepEqual(candidates(input,im),[])
	for(const p of proposals)apply(input,p)
	const model=resolve(input,true,true)
	assert.deepEqual(model.vars.map(v=>v.choices.map(q=>q.ticks)),[[2n,0n],[1n,0n]])
	cases++
}
console.log({cases})
