'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rest-split-tip')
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
	const top=node(28,32),cross=node(27,40),bottom=node(26,47)
	const axis=[edge(node(30,29),top,10),edge(top,cross,10),edge(cross,bottom,10)]
	const wing=edge(top,node(21,29),11)
	const tips=[edge(bottom,node(24,49),10),edge(bottom,node(27,50),10)]
	nodes[top].through.push(axis.slice(0,2))
	nodes[cross].through.push(axis.slice(1),[edge(node(20,40),cross,2),edge(cross,node(32,40),2)])
	for(const es of [axis,[wing],...tips.map(i=>[i])])unexplained.push({id:unexplained.length,kind:'trăsătură',edges:es,staves:[0]})
	const a=node(39,70),tip=node(38,76),b=node(40,68),c=node(44,68)
	const left=node(37,64),right=node(43,64),side=node(36,68),end=node(44,66)
	const row=[edge(node(32,64),left,4),edge(right,node(50,64),4)]
	const shaft=[edge(b,a,12),edge(a,tip,12)]
	const turnBack=[edge(c,a,13),edge(end,node(45,67),13)]
	edge(side,node(35,69),14)
	const ports=[a,b,c,left,right,side,end]
	for(const i of ports)nodes[i].masses.push(0)
	const {x,y}=nodes[b]
	const masses=[{id:0,x,y,nodes:ports,through:[row,shaft,turnBack],runs:ports.map(i=>[nodes[i].y,nodes[i].x,nodes[i].x])}]
	const heads=[{id:0,staff:0,x,y,stems:[0]}]
	const stems=[{id:0,staff:0,heads:[0],beams:[],lineIds:[12],headPoint:xy(a),freePoint:xy(tip)}]
	function xy(i){return [nodes[i].x,nodes[i].y]}
	const links={headStem:[{headId:0,stemId:0}]}
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads,stems,beams:[],symbols:[],signals:[],links,barlines:[]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses}}}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),['rest','mark'])
	const old=structuredClone(input.res)
	edges[tips[0]].lineIds=[15]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['mark'])
	edges[tips[0]].lineIds=[10]
	masses[0].through=[shaft,turnBack]
	assert.deepEqual(candidates(input,im).map(p=>p.form),['rest'])
	masses[0].through=[row,shaft,turnBack]
	for(const p of ps)apply(input,p)
	assert.deepEqual(input.res,old)
	assert.equal(r.signals.at(-1).prior.heads[0].id,0)
	assert.deepEqual(r.symbols.map(t=>t.duration),[null,null])
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
