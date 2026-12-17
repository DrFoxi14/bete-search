'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-return-chord')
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
	const tip=node(36,5),cross=node(36,10),a=node(36,16),b=node(36,22),z=node(36,28)
	const c=node(36+side*12,22),w=node(36+side*12,34)
	const path=[tip,cross,a,b,z]
	for(let i=1;i<path.length;i++)edge(path[i-1],path[i],10)
	edge(node(20,10),cross,0)
	edge(cross,node(58,10),0)
	const arm=edge(a,c,15)
	const ret=edge(c,b,2),outer=edge(c,node(36+side*19,22),2)
	nodes[c].through=[[ret,outer]]
	const end=edge(z,w,16),tail=edge(z,node(36-side*8,28),16)
	nodes[z].through=[[end,tail]]
	edge(w,node(36+side*18,34),4)
	const res={graph:{nodes,edges},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[],stems:[],beams:[],barlines:[],symbols:[],signals:[],links:{headStem:[]}}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const proof=proofs[0]
	assert.deepEqual(proof.vs,path)
	assert.deepEqual(proof.heads.map(t=>t.edge),[arm,end])
	const broken=structuredClone(im),[x,y]=point(36,13)
	broken.v[y*80+x]=0
	assert.deepEqual(candidates(input,broken),[])
	for(const v of [z,c]){
		const cut=structuredClone(input)
		cut.res.graph.nodes[v].through=[]
		assert.deepEqual(candidates(cut,im),[])
	}
	const occupied=structuredClone(input)
	occupied.relations.barlines.push({lineIds:[10]})
	assert.deepEqual(candidates(occupied,im),[])
	const claimed=structuredClone(input)
	claimed.relations.symbols.push({edges:[arm]})
	assert.deepEqual(candidates(claimed,im),[])
	apply(input,proof)
	assert.deepEqual(relations.stems[0].heads,[0,1])
	assert(relations.heads.every(h=>h.duration===null&&h.hypothesis))
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
