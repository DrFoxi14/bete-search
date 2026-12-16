'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-incidence')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const form of ["loop","end"])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const base=node(32,40),anchor=node(33,28),tip=node(30,52)
	const u=node(37,25),v=node(39,26)
	const inner=edge(u,v,11)
	const shaft=edge(base,anchor,10)
	const masses=[]
	function mass(ids){
		const id=masses.length
		const {x,y}=nodes[ids[0]]
		for(const i of ids)nodes[i].masses.push(id)
		masses.push({id,x,y,nodes:ids,through:[],runs:ids.map(i=>[nodes[i].y,nodes[i].x,nodes[i].x])})
	}
	mass([u,v,anchor])
	if(form==='loop'){
		const path=edge(base,tip,10)
		nodes[base].through.push([shaft,path])
		edge(base,node(20,40),2)
		edge(base,node(48,40),2)
		const points=[[32,40],[30,38],[29,40],[32,40]].map(([x,y])=>point(x,y))
		const loop=sampled({id:edges.length,a:base,b:base,lineIds:[2,10],points})
		for(const [x,y] of loop.points)im.v[Math.round(y)*80+Math.round(x)]=255
		edges.push(loop)
	}else{
		const left=node(30,40),right=node(34,40)
		mass([base,left,right])
		masses[1].through.push([edge(node(20,40),left,2),edge(right,node(48,40),2)])
	}
	const heads=[u,base].map((i,id)=>({id,x:nodes[i].x,y:nodes[i].y,staff:0,stems:[0]}))
	const stems=[{id:0,staff:0,heads:[0,1],beams:[],lineIds:[10],headPoint:nodes[base].pixels[0],
		freePoint:nodes[form==='loop'?tip:anchor].pixels[0],dir:'sus'}]
	const links={headStem:heads.map(h=>({headId:h.id,stemId:0,end:'jos'}))}
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads,stems,beams:[],symbols:[],signals:[],links,barlines:[]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses}}}
	const original=structuredClone(input)
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.form),[form])
	assert.deepEqual(input,original)
	edges[inner].lineIds=[10]
	assert.deepEqual(candidates(input,im),[])
	edges[inner].lineIds=[11]
	const witness=form==='loop'?nodes[base]:masses[1]
	const through=witness.through
	witness.through=[]
	assert.deepEqual(candidates(input,im),[])
	witness.through=through
	apply(input,ps[0])
	assert.deepEqual(input.res,original.res)
	assert.deepEqual(r.signals[0].prior.stem,original.relations.stems[0])
	assert.deepEqual(r.signals[0].prior.removed.heads,[original.relations.heads[1]])
	assert.deepEqual(r.stems[0].heads,[0])
	assert.deepEqual(r.stems[0].headPoint,nodes[anchor].pixels[0])
	assert.deepEqual(r.stems[0].freePoint,nodes[form==='loop'?tip:base].pixels[0])
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
