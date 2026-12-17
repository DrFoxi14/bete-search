'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-ledger-chord')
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
	const tip=node(36,16),a=node(36,28),b=node(36,34),z=node(36,40)
	const shaft=[tip,a,b,z]
	for(let i=1;i<shaft.length;i++)edge(shaft[i-1],shaft[i],10)
	const c=node(36+side*12,28),q=node(36+side*12,34),w=node(36+side*12,40)
	const first=edge(a,c,15)
	edge(a,node(36-side*12,28),3)
	edge(c,node(36+side*20,28),3)
	const spur=edge(c,node(36+side*14,31),15)
	nodes[c].through=[[first,spur]]
	const second=edge(b,q,4)
	edge(b,node(36-side*12,34),4)
	const across=edge(q,node(36+side*20,34),4)
	nodes[q].through=[[second,across]]
	const link=edge(q,w,17)
	const end=edge(z,w,18),tail=edge(z,node(36-side*8,40),18)
	const outer=edge(w,node(36+side*20,40),18)
	nodes[z].through=[[end,tail]]
	const runs=[]
	for(let i=1;i<12;i++)for(let j=35;j<40;j++){
		const [x,y]=point(36+i*side,j)
		runs.push([y,x,x])
	}
	const faces=[{id:0,boundary:{edges:[2,second,link,end]},runs}]
	const res={graph:{nodes,edges,faces},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[],stems:[],beams:[],barlines:[],symbols:[],signals:[],links:{headStem:[]},
		unexplained:[end,tail,outer].map(i=>({id:i,kind:'trăsătură',edges:[i]}))}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const proof=proofs[0]
	assert.deepEqual(proof.vs,shaft)
	assert.deepEqual(proof.heads.map(t=>t.edge),[first,second,end])
	const broken=structuredClone(im),[x,y]=point(36,37)
	broken.v[y*80+x]=0
	assert.deepEqual(candidates(input,broken),[])
	for(const v of [z,c,q]){
		const cut=structuredClone(input)
		cut.res.graph.nodes[v].through=[]
		assert.deepEqual(candidates(cut,im),[])
	}
	const claimed=structuredClone(input)
	claimed.relations.unexplained[0].class='claimed'
	assert.deepEqual(candidates(claimed,im),[])
	apply(input,proof)
	assert.deepEqual(relations.stems[0].heads,[0,1,2])
	assert(relations.heads.every(h=>h.duration===null&&h.hypothesis))
	assert(relations.unexplained.every(t=>t.ledgerHeads[0]===2))
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
