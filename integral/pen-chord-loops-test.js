'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-chord-loops')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[],unexplained=[]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>{
		x+=lean*Math.floor(y/3)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		return [x,y]
	}
	const rows=[16,28,40,52,64].map((y,i)=>{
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
	const tip=node(33,38),root=node(33,14),joint=node(33,9),end=node(33,4)
	edge(tip,root,10)
	for(const [a,b,y,line] of [[root,joint,12,11],[joint,end,6,12]]){
		for(const x of [30,36]){
			const i=edge(a,b,line),e=edges[i]
			edges[i]=sampled({...e,points:[e.points[0],point(x,y),e.points.at(-1)]})
			for(const [u,v] of edges[i].points)im.v[Math.round(v)*im.width+Math.round(u)]=255
		}
	}
	edge(end,node(30,1),13)
	edge(end,node(36,1),13)
	const [x,y]=point(33,17)
	const res={graph:{nodes,edges},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,x,y,staff:0,stems:[0],duration:1}],
		stems:[{id:0,staff:0,heads:[0],lineIds:[10],headPoint:point(33,14),freePoint:point(33,38)}],
		links:{headStem:[{headId:0,stemId:0}]},signals:[],beams:[],symbols:[]}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const duplicate=structuredClone(input)
	duplicate.res.graph.edges[2].points=duplicate.res.graph.edges[1].points
	assert.deepEqual(candidates(duplicate,im),[])
	const conflict=structuredClone(input)
	conflict.relations.symbols.push({edges:[3]})
	assert.deepEqual(candidates(conflict,im),[])
	const broken=structuredClone(im),[u,v]=point(30,6)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.stems[0].heads,[0,1,2])
	assert(relations.heads.every(h=>h.duration===null))
	assert.equal(relations.signals[0].prior.heads[0].duration,1)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
