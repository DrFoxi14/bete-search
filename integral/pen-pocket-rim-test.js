'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-pocket-rim')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[],unexplained=[]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>{
		x+=lean*Math.round((y-28)/3)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		return [x,y]
	}
	const rows=[10,16,22,28,34].map((y,i)=>{
		const [x0,y0]=point(32,y)
		return {a:x0*n[0]+y0*n[1],b:0,lineIds:[i]}
	})
	function node(x,y){
		const p=point(x,y),id=nodes.length
		nodes.push({id,x:p[0],y:p[1],pixels:[p],through:[],masses:[]})
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line??id+10],points:[a,b].map(i=>nodes[i].pixels[0])})
		for(const [x,y] of e.points)im.v[Math.round(y)*80+Math.round(x)]=255
		edges.push(e)

		return id
	}
	const a=node(30,28),b=node(42,28),c=node(42,34),z=node(30,34)
	const path=[edge(a,b),edge(b,c,8),edge(z,a)]
	const first=edge(b,node(51,28),3),last=edge(node(21,34),z,4)
	const spur=edge(a,node(25,28),3)
	const mass={id:0,nodes:[z,c],runs:[],holes:0}
	for(const i of [z,c])nodes[i].masses=[0]
	for(let i=30;i<=42;i++){
		const [x,y]=point(i,34)
		mass.runs.push([y,x,x])
		im.v[y*80+x]=255
	}
	const runs=[]
	for(let i=31;i<42;i++)for(let j=29;j<34;j++){
		const [x,y]=point(i,j)
		runs.push([y,x,x])
	}
	const res={graph:{nodes,edges,masses:[mass],faces:[{id:0,boundary:{edges:[...path,spur],masses:[0]},runs}]},lines:[]}
	const [x,y]=point(36,34)
	const stem={id:5,staff:0,heads:[4],beams:[],lineIds:[8],freePoint:point(42,28),headPoint:point(42,34)}
	const h={id:4,x,y,staff:0,hollow:false,stems:[5],duration:1,alternatives:[{fill:'gol',faces:[0]}]}
	const relations={staves:[{id:0,rows}],stems:[stem],heads:[h],signals:[{kind:'umplere-ambiguă',heads:[4],stems:[5],faces:[0]}],
		beams:[],beamGroups:[],links:{headStem:[{headId:4,stemId:5}]}}
	const input={res,relations},before=structuredClone(input)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const broken=structuredClone(im)
	broken.v[y*80+x]=0
	assert.deepEqual(candidates(input,broken),[])
	for(const i of [first,last]){
		const missing=structuredClone(input)
		missing.res.graph.edges[i].lineIds=[1]
		assert.deepEqual(candidates(missing,im),[])
	}
	const fork=structuredClone(input)
	fork.relations.signals.push({kind:'other',stems:[5]})
	assert.deepEqual(candidates(fork,im),[])
	apply(input,proofs[0])
	assert.equal(h.duration,null)
	assert(h.hollow)
	assert.deepEqual(h.stems,[])
	assert.deepEqual(relations.signals[0].prior.heads,before.relations.heads)
	assert.deepEqual(relations.signals[0].prior.signals,before.relations.signals)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before.res)
	cases++
}
console.log({cases})
