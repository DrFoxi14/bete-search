'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-branch-repeat')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const side of [-1,1])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[],unexplained=[]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>{
		x+=lean*Math.round((y-28)/3)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		return [x,y]
	}
	const rows=[10,16,22,28,34].map((y,i)=>{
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
	const a=node(36,16),b=node(36,22)
	edge(node(36,9),a,10)
	edge(a,b,10)
	edge(b,node(36,29),10)
	for(const [v,y,row] of [[a,16,1],[b,22,2]]){
		const w=node(36+side*12,y+2)
		edge(v,node(36-side*14,y),row)
		edge(v,w,20+row)
		edge(w,node(36+side*17,y+5),20+row)
		edge(w,node(36+side*22,y),row)
	}
	const [x,y]=point(36+side*12,18)
	const res={graph:{nodes,edges},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,x,y,staff:0,stems:[5]},{id:1,x:0,y:0,staff:0,stems:[5]}],
		stems:[{id:5,staff:0,heads:[0,1],lineIds:[10]}],beams:[],barlines:[],symbols:[],signals:[],links:{headStem:[]}}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const proof=proofs[0]
	assert.equal(proof.anchor,0)
	assert.deepEqual(proof.roots,[a,b])
	const broken=structuredClone(im),[u,v]=point(36,19)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	const unrelated=structuredClone(input)
	unrelated.relations.stems[0].heads=[1,2]
	assert.deepEqual(candidates(unrelated,im),[])
	const duplicate=structuredClone(input)
	duplicate.relations.heads.push({...proof.heads[0],id:2})
	assert.deepEqual(candidates(duplicate,im),[])
	apply(input,proof)
	assert.deepEqual(relations.stems[0].heads,[0,1,2])
	assert(relations.heads.every(h=>h.duration===null))
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
