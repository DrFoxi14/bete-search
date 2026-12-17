'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-dot-displacement')
const {project}=require('./score-dot-displacement')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/6))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[]
	function node(u,v){
		const [x,y]=xy(u,v),id=nodes.length
		nodes.push({x,y,id,pixels:[[x,y]],through:[],degree:0})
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
	const root=node(0,-5),tip=node(0,-2),joint=node(-5,-3)
	const shaft=edge(node(0,-20),root,1),end=edge(root,tip,1)
	const a=edge(root,joint,2),b=edge(joint,node(-15,5),2)
	nodes[root].through.push([shaft,end])
	nodes[joint].through.push([a,b])
	const [x,y]=xy(9,-4)
	im.v[y*64+x]=1
	const masses=[{id:0,x,y,holes:0,nodes:[],runs:[[y,x,x]]}]
	const h={id:0,x,y,staff:0,stems:[0]}
	const s={id:0,staff:0,heads:[0],beams:[1],lineIds:[1],headPoint:xy(0,-2)}
	const rows=[-16,-8,0,8,16].map(v=>({a:32*(n[0]+n[1])+v,b:0}))
	const stroke={kind:'trăsătură',id:1,edges:[b,a],touches:{stems:[0],heads:[],barlines:[],beams:[],rows:[[0,2]]}}
	const r={frame,heads:[h],stems:[s],staves:[{id:0,rows}],symbols:[],signals:[],unexplained:[stroke],links:{headStem:[{headId:0,stemId:0}]}}
	const input={res:{graph:{nodes,edges,masses}},relations:r}
	const read=()=>candidates(input,im)
	const claims=read()
	assert.equal(claims.length,1)
	const view=project(input,{claims})
	assert.equal(view.relations.heads[0].duration,null)
	assert.equal(view.relations.signals[0].items[0].id,0)
	assert.deepEqual(view.relations.signals[0].prior.head,h)
	assert.throws(()=>project(view,{claims}),/Stale/)
	r.symbols.push({edges:[a]})
	assert.equal(read().length,0)
	r.symbols.pop()
	r.signals.push({items:[{kind:'masă',id:0}]})
	assert.equal(read().length,0)
	r.signals.pop()
	im.v[y*64+x]=0
	assert.equal(read().length,0)
	im.v[y*64+x]=1
	nodes[joint].through=[]
	assert.equal(read().length,0)
	cases++
}
console.log({cases})
