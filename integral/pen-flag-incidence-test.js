'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-incidence')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const coords=[[8,30],[8,20],[8,10],[28,10],[28,30],[17,20],[17,30],[24,10]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],degree:0,masses:[],through:[]}))
	const edges=[],lines=[]
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	add(0,1,0)
	add(1,2,0)
	add(2,3,1)
	add(3,4,2)
	add(1,5,3)
	add(0,6,4)
	const s={id:0,heads:[0],freePoint:coords[2],headPoint:coords[0],lineIds:[0],beams:[0,1],alternatives:[{source:'steag'}]}
	const u={kind:'trăsătură',id:0,edges:[4]}
	const f={kind:'steag-ambiguu',items:[{kind:u.kind,id:0}],stems:[0],flags:1}
	const span={id:0,stems:[0,1],edges:[2],lineIds:[1]}
	const input={res:{graph:{nodes,edges},lines},relations:{
		stems:[s,{id:1,heads:[1],lineIds:[2],freePoint:coords[3]}],signals:[f],unexplained:[u],
		beams:[span,{id:1,stems:[0],edges:[4],lineIds:[3]}]}}
	const original=im.v.slice()
	const check=reason=>{
		const ps=candidates(input,im)
		assert.deepEqual(ps.map(p=>p.reason),[reason])
		const copy=structuredClone(input)
		apply(copy,ps[0])
		assert.deepEqual(copy.relations.signals[0].prior.signal,f)
		assert.deepEqual(copy.relations.stems[0].alternatives,[])
		assert.deepEqual(candidates(copy,im),[])
		assert.deepEqual(original,im.v)
		cases++
	}
	check('secondary')
	span.open=true
	assert.deepEqual(candidates(input,im),[])
	span.open=false
	const [x,y]=edges[2].points[Math.floor(edges[2].points.length/2)].map(Math.round)
	im.v[y*size+x]=0
	assert.deepEqual(candidates(input,im),[])
	im.v.set(original)
	u.edges=[2]
	check('span')
	u.edges=[5]
	check('head')
	;[s.headPoint,s.freePoint]=[s.freePoint,s.headPoint]
	assert.deepEqual(candidates(input,im),[])
}
console.log({incidence:cases})
