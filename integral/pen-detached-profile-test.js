'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-detached-profile')
const {sampled}=require('./anchor-cycle')
let count=0
for(const side of [-1,1])for(const dir of [-1,1])for(let turn=0;turn<4;turn++)for(const cross of [false,true])for(const reverse of [false,true]){
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(u,v)=>[50+side*u*d[0]+dir*v*n[0],50+side*u*d[1]+dir*v*n[1]]
	const node=(u,v)=>{
		const id=nodes.length,[x,y]=point(u,v)
		nodes.push({id,x,y,pixels:[[x,y]],masses:[]})
		return id
	}
	const im={width:100,height:100,v:new Uint8Array(10000)},nodes=[],edges=[]
	function edge(a,b,line){
		if(reverse)[b,a]=[a,b]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*100+Math.round(x)]=255
	}
	const origin=point(0,0),rows=[-20,-10,0,10,20].map((v,i)=>({a:n[0]*origin[0]+n[1]*origin[1]+v,b:0,lineIds:[i]}))
	const a=node(2,5),b=node(10,15)
	if(cross){
		const c=node(6,10)
		edge(a,c,8)
		edge(c,b,8)
		edge(node(-2,10),c,2+dir)
		edge(c,node(25,10),2+dir)
	}else edge(a,b,8)
	const stems=[0,20,30].map((u,id)=>({id,staff:0,lineIds:[20+id],heads:id?[id]:[],beams:[1],headPoint:point(u,0),freePoint:point(u,-18)}))
	const heads=[1,2].map(id=>{
		const [x,y]=point(10+10*id+5,9)
		return {id,x,y,staff:0,stems:[id]}
	})
	const r={frame:{d,n},stems,heads,staves:[{id:0,rows}],barlines:[],symbols:[],beams:[{id:1,stems:[0,1,2],lineIds:[9]}],links:{headStem:[]},signals:[]}
	const input={relations:r,res:{graph:{nodes,edges},lines:[]}}
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	const original=im.v.slice()
	im.v[nodes[a].y*100+nodes[a].x]=0
	assert.deepEqual(candidates(input,im),[])
	im.v.set(original)
	r.symbols.push({edges:[0]})
	assert.deepEqual(candidates(input,im),[])
	r.symbols.pop()
	const prior=heads[0]
	const [x,y]=point(17,9)
	heads[0]={...prior,x,y}
	assert.deepEqual(candidates(input,im),[])
	heads[0]=prior
	edge(node(11,5),node(14,7),10)
	assert.deepEqual(candidates(input,im),[])
	edges.pop()
	apply(input,ps[0])
	assert.equal(r.links.headStem[0].contact,'detached')
	assert.equal(r.heads.at(-1).duration,null)
	assert.deepEqual(candidates(input,im),[])
	assert.throws(()=>apply(input,ps[0]))
	count++
}
console.log({count})
