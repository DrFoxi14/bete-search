'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-chord-arms')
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
	const tip=node(33,38),base=node(33,19),port=node(33,16),a=node(33,12),b=node(33,6)
	edge(tip,base,10)
	edge(port,a,11)
	edge(a,b,11)
	nodes[base].masses=[0]
	nodes[port].masses=[0]
	for(const [v,y,line] of [[a,12,12],[b,6,13]]){
		nodes[v].through.push([edge(v,node(18,y),line),edge(v,node(48,y),line)])
		edge(v,node(36,y-2),11)
		const end=node(24,y-3)
		edge(v,end,line+2)
		if(v===b){
			edge(end,node(21,1),15)
			edge(end,node(23,1),15)
		}
	}
	const [x,y]=point(33,18)
	const res={graph:{nodes,edges,masses:[{id:0,x,y,nodes:[base,port]}]},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,x,y,staff:0,stems:[0],duration:1}],
		stems:[{id:0,staff:0,heads:[0],lineIds:[10],headPoint:point(33,19),freePoint:point(33,38)}],
		links:{headStem:[{headId:0,stemId:0}]},signals:[],beams:[],symbols:[]}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const missing=structuredClone(input)
	missing.res.graph.nodes[b].through=[]
	assert.deepEqual(candidates(missing,im),[])
	const conflict=structuredClone(input)
	conflict.relations.symbols.push({edges:[3]})
	assert.deepEqual(candidates(conflict,im),[])
	const broken=structuredClone(im),[u,v]=point(18,6)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.stems[0].heads,[0,1,2])
	assert(relations.heads.every(h=>h.duration===null))
	assert.equal(relations.signals[0].prior.heads[0].duration,1)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	const chain=require('./score-ledger-chain')
	const previous={ledgerPorts:{claims:[]},ledgerArm:{claims:[]}}
	const read=(image=im)=>chain.review(input,image,previous)
	for(const node of nodes)node.degree=edges.filter(e=>e.a===node.id||e.b===node.id).length
	relations.unexplained=proofs[0].heads.map((h,id)=>({id,edges:h.cross,kind:'trăsătură'}))
	const trial=read()
	assert.equal(trial.claims.length,1)
	const view=chain.project(input,trial)
	assert.deepEqual(view.relations.unexplained.map(t=>t.ledgerHeads),[[1,2],[2]])
	assert(relations.unexplained.every(t=>!t.class))
	assert.deepEqual(read(broken).claims,[])
	previous.ledgerPorts.claims.push({ids:[0]})
	assert.deepEqual(read().claims,[])
	previous.ledgerPorts.claims.pop()
	relations.symbols.push({edges:[3]})
	assert.deepEqual(read().claims,[])
	relations.symbols.pop()
	nodes[b].through=[]
	assert.deepEqual(read().claims,[])
	cases++
}
console.log({cases})
