'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-exterior-contour')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[],unexplained=[]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>{
		x+=lean*Math.floor(y/3)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		return [x,y]
	}
	const rows=[4,8,12,16,20].map((y,i)=>{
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
	const a=node(30,34),b=node(42,34),joint=node(36,28)
	nodes[a].masses=[0]
	nodes[b].masses=[0]
	const left=edge(node(23,34),a),right=edge(b,node(51,34))
	const spur=edge(joint,node(36,25))
	const boundary={masses:[0],edges:[spur]}
	for(const sign of [-1,1]){
		const path=[]
		for(let i=0;i<6;i++)path.push(point(36+i*sign,28))
		for(let j=28;j<=34;j++)path.push(point(36+6*sign,j))
		if(reverse)path.reverse()
		const id=edges.length,end=sign<0?a:b
		edges.push({id,lineIds:[id+10],a:reverse?end:joint,b:reverse?joint:end,points:path})
		boundary.edges.push(id)
		for(const [x,y] of path)im.v[y*80+x]=255
	}
	const runs=[]
	for(let i=31;i<42;i++)for(let j=29;j<34;j++){
		const [x,y]=point(i,j)
		runs.push([y,x,x])
	}
	const mass={id:0,nodes:[a,b],holes:0,runs:[]}
	;[mass.x,mass.y]=point(36,34)
	for(let i=30;i<=42;i++){
		const [x,y]=point(i,34)
		mass.runs.push([y,x,x])
		im.v[y*80+x]=255
	}
	const res={graph:{nodes,edges,faces:[{id:0,boundary,runs}],masses:[mass]},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows},{id:1,rows:rows.map(q=>({...q,a:q.a+44}))}],
		heads:[],stems:[],beams:[],barlines:[],symbols:[],signals:[],unexplained:[left,right].map(id=>({id,kind:'trăsătură',edges:[id]}))}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const u=d[0]*mass.x+d[1]*mass.y
	assert.deepEqual(candidates(input,im,[[u-1,u+1]]),proofs)
	assert.deepEqual(candidates(input,im,[[u+1,u+2]]),[])
	const broken=structuredClone(im),[x,y]=point(36,34)
	broken.v[y*80+x]=0
	assert.deepEqual(candidates(input,broken),[])
	const occupied=structuredClone(input)
	occupied.relations.unexplained[0].class='claimed'
	assert.deepEqual(candidates(occupied,im),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.heads[0].staves,[0,1])
	assert.equal(relations.heads[0].duration,null)
	assert.equal(relations.heads[0].staff,null)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
