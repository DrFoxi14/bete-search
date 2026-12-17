'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-staff-bridge')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/6))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[],masses=[],heads=[]
	function node(u,v){
		const [x,y]=xy(u,v),id=nodes.length
		nodes.push({x,y,id,pixels:[[x,y]],degree:0,through:[]})
		return id
	}
	function edge(a,b,line){
		if(sign<0)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		nodes[a].degree++
		nodes[b].degree++
		edges.push(e)
		return id
	}
	const start=node(0,-10),junction=node(0,-2),end=node(0,2),port=node(0,6),joint=node(0,12)
	const origin=[edge(node(-8,-12),node(-2,-12),0),edge(node(2,-12),node(8,-12),0)]
	nodes[junction].through.push([edge(start,junction,1),edge(junction,end,1)])
	const arms=[edge(node(-8,-2),junction,3),edge(junction,node(8,-2),4)]
	nodes[joint].through.push([edge(port,joint,1),edge(joint,node(0,16),1)])
	nodes[joint].through.push([edge(node(-8,12),joint,2),edge(joint,node(8,12),2)])
	const runs=[]
	for(let v=2;v<=6;v++){
		const [x,y]=xy(0,v)
		runs.push([y,x,x])
		im.v[y*im.width+x]=255
	}
	const [x,y]=xy(0,-12),[u,v]=xy(0,4)
	masses.push({id:0,x,y,nodes:[start],through:[origin]},{id:1,x:u,y:v,nodes:[junction,end,port],runs})
	heads.push({id:0,x,y,staff:0,stems:[0]},{id:1,x:u,y:v,staff:0,stems:[0]})
	const r={frame,heads,stems:[{id:0,staff:0,heads:[0,1],lineIds:[1],headPoint:xy(0,-10),freePoint:xy(0,2)}],
		staves:[-12,12].map((w,id)=>({id,U0:-100,U1:100,rows:[{a:32*(n[0]+n[1])+sign*w,b:0,lineIds:[id*2]}]})),
		unexplained:arms.map(id=>({id,edges:[id],kind:'trăsătură'}))}
	const lines=[0,1,2,3,4].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const read=()=>candidates({res:{lines,graph:{nodes,edges,masses}},relations:r},im)
	const [q]=read()
	assert.equal(q.staff,1)
	assert.equal(q.arms.length,1)
	im.v[v*im.width+u]=0
	assert.equal(read().length,0)
	im.v[v*im.width+u]=255
	nodes[joint].through.pop()
	assert.equal(read().length,0)
	cases++
}
assert.equal(cases,24)
