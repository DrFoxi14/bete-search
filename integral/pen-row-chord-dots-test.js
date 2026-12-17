'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-chord-dots')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const masses=[],heads=[],branchContacts=[]
	for(const i of [1,2]){
		const y=10+i*6,root=node(28,y),a=node(35,y),b=node(39,y)
		const through=[[edge(root,a,i),edge(b,node(51,y),i)]]
		const id=masses.length
		const runs=[]
		for(let j=35;j<=39;j++){
			const [u,v]=point(j,y)
			im.v[v*80+u]=255
			runs.push([v,u,u])
		}
		nodes[a].masses=nodes[b].masses=[id]
		const pos=(v)=>({x:v[0],y:v[1]})
		masses.push({id,nodes:[a,b],through,runs,holes:0,...pos(point(37,y))})
		heads.push({id,staff:0,stems:[5],...pos(point(22,y))})
		branchContacts.push({head:id,node:root})
		unexplained.push({id,kind:'masă',touches:{heads:[],stems:[],beams:[],barlines:[],rows:[[0,i]]}})
	}
	const res={graph:{nodes,edges,masses},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads,stems:[{id:5,staff:0,heads:[0,1],branchContacts}],signals:[],symbols:[],unexplained}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const proof=proofs[0]
	assert.deepEqual(proof.marks.map(t=>[t.head,t.id]),[[0,0],[1,1]])
	const broken=structuredClone(im),[x,y]=point(37,16)
	broken.v[y*80+x]=0
	assert.deepEqual(candidates(input,broken),[])
	const occupied=structuredClone(input)
	occupied.relations.symbols.push({masses:[1]})
	assert.deepEqual(candidates(occupied,im),[])
	const reversed=structuredClone(input)
	reversed.relations.frame.d=d.map(v=>-v)
	assert.deepEqual(candidates(reversed,im),[])
	const missing=structuredClone(input)
	missing.res.graph.masses[0].through=[]
	assert.deepEqual(candidates(missing,im),[])
	apply(input,proof)
	assert.deepEqual(relations.signals.map(t=>t.dots),[1,1])
	assert(heads.every(h=>h.duration===null))
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
