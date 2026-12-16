'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-dot-exterior')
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
	const left=node(28,10),right=node(34,10)
	const ports=[edge(node(24,10),left,12),edge(right,node(39,10),12)]
	function mass(x0,y0){
		const [x,y]=point(x0,y0)
		im.v[y*im.width+x]=255
		return {x,y,nodes:[],runs:[[y,x,x]],through:[]}
	}
	const body={...mass(31,10),id:0,nodes:[left,right],through:[ports]}
	const dot={...mass(43,10),id:1}
	const heads=[{id:0,x:body.x,y:body.y,staff:0,stems:[0],duration:1}]
	const stems=[{id:0,heads:[0],staff:0,lineIds:[15]}]
	const boundary=x=>{const [a,b]=point(x,10);return {U:a*d[0]+b*d[1],staves:[0]}}
	const r={frame:{d,n},staves:[{id:0,rows}],unexplained,heads,stems,symbols:[],signals:[],barlines:[boundary(55)]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses:[body,dot]}}}
	const original=structuredClone(input)
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(p=>p.id),[1])
	assert.deepEqual(input,original)
	r.barlines.push(boundary(41))
	assert.deepEqual(candidates(input,im),[])
	r.barlines.pop()
	body.through=[]
	assert.deepEqual(candidates(input,im),[])
	body.through=[ports]
	input.res.graph.masses.push({...mass(48,10),id:2})
	assert.deepEqual(candidates(input,im),[])
	input.res.graph.masses.pop()
	apply(input,ps[0])
	assert.deepEqual(input.res,original.res)
	assert.equal(heads[0].duration,null)
	assert.equal(r.signals[0].priorDuration,1)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
