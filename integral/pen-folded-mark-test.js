'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-folded-mark')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/6))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[]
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
	const a=node(2,-12),u=node(0,-6),b=node(-2,0),v=node(0,6),w=node(5,6)
	nodes[u].through.push([edge(a,u,0),edge(u,b,0)],[edge(node(-9,-6),u,1),edge(u,node(9,-6),1)])
	nodes[v].through.push([edge(b,v,2),edge(v,node(-2,10),2)])
	const shared=edge(v,w,3)
	nodes[v].through.push([edge(node(-8,6),v,3),shared])
	nodes[w].through.push([shared,edge(w,node(10,6),3)])
	edge(w,node(4,11),4)
	for(const t of nodes)t.masses=[]
	const lines=[0,1,2,3,4].map(id=>({id,points:edges.filter(e=>e.lineIds[0]===id).flatMap(e=>e.points)}))
	const r={frame,heads:[{id:0,staff:0,stems:[0]}],signals:[],unexplained:[],links:{accidentalHead:[]},
		stems:[{id:0,heads:[0],beams:[],staff:0,freePoint:xy(2,-12),headPoint:xy(-2,0)}],
		staves:[{id:0,rows:[{lineIds:[1]},{lineIds:[3]}]}]}
	const read=()=>candidates({res:{lines,graph:{nodes,edges}},relations:r},im)
	const [q]=read()
	assert.equal(q.head,0)
	for(const id of q.evidence){
		const pts=edges[id].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
		const k=x+y*64,val=im.v[k]
		im.v[k]=0
		assert.equal(read().length,0)
		im.v[k]=val
	}
	r.staves[0].rows.splice(1,0,{lineIds:[]})
	assert.equal(read().length,0)
	r.staves[0].rows.splice(1,1)
	nodes[w].through=[]
	assert.equal(read().length,0)
	cases++
}
assert.equal(cases,24)
