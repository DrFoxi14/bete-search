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
	if(cross){
		const conflict=require('./pen-detached-conflict')
		const other=structuredClone(input),q=other.relations
		other.res.graph.nodes[2].through=[[0,1],[2,3]]
		q.stems.push({id:3,staff:0,lineIds:[8],heads:[0],beams:[],headPoint:point(2,5),freePoint:point(10,15)})
		const [x,y]=point(3,8)
		q.heads.push({id:0,x,y,staff:0,stems:[3]})
		q.links.headStem.push({stemId:3,headId:0})
		assert.deepEqual(conflict.candidates(other,im),[])
		q.stems[2].headPoint=point(-20,0)
		q.stems[2].freePoint=point(-20,-18)
		const [hx,hy]=point(-15,9)
		Object.assign(q.heads[1],{x:hx,y:hy})
		assert.deepEqual(candidates(other,im),[])
		const options=conflict.candidates(other,im)
		assert.equal(options.length,1)
		q.links.accidentalHead=[{head:0}]
		assert.deepEqual(conflict.candidates(other,im),[])
		q.links.accidentalHead=[]
		conflict.apply(other,options[0])
		assert.equal(q.signals.at(-1).competing.heads[0].id,0)
		assert.deepEqual(q.signals.at(-1).competing.links,[{stemId:3,headId:0}])
		assert.equal(q.heads.at(-1).duration,null)
		assert.deepEqual(conflict.candidates(other,im),[])
	}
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
