'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-beam-return')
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
	const left=node(14,20),middle=node(28,20),contact=node(45,24),root=node(45,28),tip=node(45,52)
	const start=node(43,26),end=node(36,24),port=node(42,28)
	edge(left,middle,10)
	edge(middle,contact,10)
	edge(start,end,12)
	edge(root,tip,11)
	const arm=edge(tip,node(36,56),13)
	const through=[edge(port,node(24,28),1),edge(root,node(55,28),1)]
	const [x,y]=point(45,26)
	const mass={id:0,x,y,nodes:[root,contact,start,port],through:[through],runs:[[y,x,x]]}
	im.v[y*80+x]=255
	for(const v of mass.nodes)nodes[v].masses=[0]
	const res={graph:{nodes,edges,masses:[mass]},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,x,y,staff:0,stems:[0],duration:1}],
		stems:[{id:0,staff:0,heads:[0],lineIds:[11],headPoint:point(45,28),freePoint:point(45,52),beams:[],beamCount:0},
			...[14,28].map((x,i)=>({id:i+1,staff:0,heads:[],lineIds:[],freePoint:point(x,20),beams:[0]}))],
		links:{headStem:[{headId:0,stemId:0}],beamStem:[],accidentalHead:[]},symbols:[],
		signals:[{kind:'steag-ambiguu',heads:[0],stems:[0],items:[{kind:'trăsătură',id:0}]}],
		unexplained:[{kind:'trăsătură',id:0,edges:[arm]}],beams:[{id:0,lineIds:[10],stems:[1,2]}],beamGroups:[[1,2]]}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const missing=structuredClone(input)
	missing.res.graph.masses[0].through=[]
	assert.deepEqual(candidates(missing,im),[])
	const conflict=structuredClone(input)
	conflict.relations.links.accidentalHead.push({headId:0})
	assert.deepEqual(candidates(conflict,im),[])
	const broken=structuredClone(im),[u,v]=point(36,24)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.beamGroups,[[1,2,0]])
	assert.deepEqual(relations.beams[1].stems,[0])
	assert.deepEqual(relations.stems[0].headPoint,point(45,52))
	assert.deepEqual(relations.stems[0].beams,[0,1])
	assert.equal(relations.heads[0].duration,null)
	assert.equal(relations.signals[0].prior.head.duration,1)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
