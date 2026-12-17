'use strict'
const assert=require('node:assert/strict')
const {candidates,apply,fork}=require('./pen-prefix-profile')
const {sampled}=require('./anchor-cycle')
let count=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const shear of [-1,0,1])for(const reverse of [false,true]){
	const n=[-d[1],d[0]],nodes=[],edges=[],im={width:160,height:160,v:new Uint8Array(160*160)}
	const point=(u,v)=>[80+u*d[0]+(v+shear*u)*n[0],80+u*d[1]+(v+shear*u)*n[1]]
	function node(p){
		const id=nodes.length
		nodes.push({id,x:p[0],y:p[1],pixels:[p],masses:[]})
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		for(const [x,y] of e.points)im.v[Math.round(y)*160+Math.round(x)]=255
		edges.push(e)
	}
	const heads=[],masses=[],stems=[]
	for(const id of [0,1]){
		const x0=id?15:-35,y0=id?8:-9
		const base=point(x0,y0),a=node(base),b=id?node(point(x0+3,y0)):a
		if(a!==b)edge(a,b,id)
		for(const side of [-1,1]){
			edge(a,node(point(x0-4,y0+side*5)),id)
			edge(b,node(point(x0+6,y0+side*6)),id)
		}
		const [x,y]=base,[tx,ty]=point(x0+16,y0)
		masses.push({id,nodes:[...new Set([a,b])],runs:[[y,x,x]],x,y})
		heads.push({id,x,y,staff:0,pos:id,stems:[id]},{id:id+2,x:tx,y:ty,staff:0,pos:id,stems:[id+2]})
		stems.push({id,staff:0,lineIds:[id],heads:[id],beams:[],headPoint:base})
	}
	const r={frame:{d,n},stems,heads,barlines:[],symbols:[],signals:[],links:{headStem:[],accidentalHead:[]}}
	const input={res:{graph:{nodes,edges,masses},lines:[]},relations:r}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(t=>t.vertices.length),[1,2])
	r.barlines.push({U:point(-25,0).reduce((s,x,i)=>s+x*d[i],0),staves:[0]})
	assert.deepEqual(candidates(input,im),[])
	r.barlines.pop()
	heads[1].pos=1
	assert.deepEqual(candidates(input,im),[])
	heads[1].pos=0
	r.links.accidentalHead.push({head:2})
	assert.deepEqual(candidates(input,im),[])
	r.links.accidentalHead.pop()
	stems[0].beams.push(0)
	assert.deepEqual(candidates(input,im),[])
	stems[0].beams.pop()
	for(const p of ps)apply(input,p)
	assert.deepEqual(r.links.accidentalHead.map(t=>t.head),[2,3])
	assert(r.symbols.every(t=>t.duration===null&&t.hypothesis))
	assert.deepEqual(candidates(input,im),[])
	count++
}
const at=new Map([[0,[1,1,2,3].map(b=>({a:0,b}))]])
assert.equal(fork(0,{nodes:[0]},()=>true,at),undefined)
console.log({count})
