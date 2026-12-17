'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-space-contour')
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
	const body=[edge(a,b,3),edge(b,c),edge(c,z,4),edge(z,a)]
	const outer=[edge(node(22,28),a,3),edge(b,node(51,28),3),edge(c,node(51,34),4),edge(z,node(22,34),4)]
	nodes[a].through=[[body[3],body[0]]]
	nodes[b].through=[[body[0],body[1]]]
	const runs=[]
	for(let i=31;i<42;i++)for(let j=29;j<34;j++){
		const [x,y]=point(i,j)
		runs.push([y,x,x])
	}
	const faces=[{id:0,boundary:{edges:body},runs}]
	const res={graph:{nodes,edges,faces},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[],stems:[],beams:[],barlines:[],symbols:[],signals:[],unexplained}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const broken=structuredClone(im),[u,v]=point(36,28)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	const straight=structuredClone(input)
	straight.res.graph.nodes[b].through=[[body[0],outer[1]]]
	assert.deepEqual(candidates(straight,im),[])
	const occupied=structuredClone(input)
	occupied.relations.barlines.push({lineIds:edges[body[1]].lineIds})
	assert.deepEqual(candidates(occupied,im),[])
	const separate=structuredClone(input)
	separate.relations.staves[0].rows[3].lineIds=[]
	assert.deepEqual(candidates(separate,im),[])
	apply(input,proofs[0])
	assert.equal(relations.heads[0].duration,null)
	assert.equal(relations.heads[0].hypothesis,true)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
