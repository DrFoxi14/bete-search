'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rim-stem')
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
	const body=[edge(a,b,3),edge(b,c),edge(c,z),edge(z,a,8)]
	const tail=edge(node(22,28),a,3)
	nodes[a].through=[[body[0],tail]]
	for(const n of nodes)n.degree=edges.filter(e=>e.a===n.id||e.b===n.id).length
	const runs=[]
	for(let i=31;i<42;i++)for(let j=29;j<34;j++){
		const [x,y]=point(i,j)
		runs.push([y,x,x])
	}
	const res={graph:{nodes,edges,faces:[{id:0,boundary:{edges:body},runs}]}}
	const [x,y]=point(36,31)
	const stem={id:5,staff:0,heads:[4],beams:[],lineIds:[8],x1:nodes[a].x,y1:nodes[a].y,x2:nodes[z].x,y2:nodes[z].y}
	const h={id:4,x,y,staff:0,hollow:true,stems:[5],duration:2}
	const relations={staves:[{id:0,rows}],stems:[stem],heads:[h],signals:[],beams:[],beamGroups:[],
		links:{headStem:[{headId:4,stemId:5}]}}
	const input={res,relations},before=structuredClone(input)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const broken=structuredClone(im),[u,v]=point(36,28)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	const exits=structuredClone(input)
	exits.res.graph.nodes[z].degree++
	assert.deepEqual(candidates(exits,im),[])
	const open=structuredClone(input)
	open.res.graph.nodes[a].through=[]
	assert.deepEqual(candidates(open,im),[])
	const beamed=structuredClone(input)
	beamed.relations.stems[0].beams=[8]
	assert.deepEqual(candidates(beamed,im),[])
	apply(input,proofs[0])
	assert.equal(h.duration,null)
	assert.deepEqual(h.stems,[])
	assert.deepEqual(relations.signals[0].prior.heads,before.relations.heads)
	assert.deepEqual(relations.signals[0].prior.stems,before.relations.stems)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before.res)
	cases++
}
console.log({cases})
