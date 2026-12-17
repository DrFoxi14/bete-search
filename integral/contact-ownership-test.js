'use strict'
const assert=require('node:assert/strict')
const {terminal}=require('./row-terminal')
const {bracket,single}=require('./space-ports')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense],size=21
	const xy=(u,v)=>[10+u*d[0]+v*n[0],10+u*d[1]+v*n[1]]
	const key=([x,y])=>x+y*size
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const m={nodes:[],runs:[]}
	for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
		const p=xy(u,v)
		m.runs.push([p[1],p[0],p[0]])
		im.v[key(p)]=255
	}
	const h={x:10,y:10,hollow:false,stems:[5],id:2}
	const graph={nodes:[],edges:[]}
	function attach(u,v,line){
		const id=graph.nodes.length,p=xy(u,v)
		m.nodes.push(id)
		im.v[key(p)]=255
		graph.nodes.push({id,pixels:[p]})
		graph.edges.push({id,a:id,b:id+20,lineIds:[line]})
	}
	attach(-3,-1,42)
	attach(3,-1,42)
	attach(1,3,7)
	const input={res:{graph},relations:{stems:[{id:5,lineIds:[7],heads:[2]}]}}
	const run=()=>terminal(input,h,m,{through:[[0,1]]},im)
	assert.equal(run().shaft.edge,2)
	graph.edges[1].lineIds.push(7)
	assert(!run())
	graph.edges[1].lineIds.pop()
	for(const node of graph.nodes){
		const k=key(node.pixels[0])
		im.v[k]=0
		assert(!run())
		im.v[k]=255
	}
	attach(-1,3,7)
	assert(!run())
	const contacts=[{row:0,nodes:[0,1]},{row:1,nodes:[2,3]}]
	const check=()=>bracket(h,m,graph,contacts,im)
	assert(check())
	contacts[1].row=2
	assert(!check())
	contacts[1].row=1
	contacts[1].nodes[0]=1
	assert(!check())
	contacts[1].nodes[0]=2
	for(let i=-2;i<=2;i++)im.v[key(xy(i,1))]=0
	assert(!check())
	assert(!single({indices:[0,1,2]},1,[{},null],[contacts[0]]))
	assert(single({indices:[-1,0,1]},1,[{},null],[contacts[0]]))
}
console.log('contact ownership OK')
