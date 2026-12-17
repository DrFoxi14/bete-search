'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-gap-chord')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/6))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[],masses=[],heads=[]
	function node(u,v){
		const [x,y]=xy(u,v),id=nodes.length
		nodes.push({x,y,id,pixels:[[x,y]],degree:0})
		return id
	}
	function edge(a,b,line){
		if(sign<0)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		nodes[a].degree++
		nodes[b].degree++
		edges.push(e)
		return id
	}
	const start=node(0,-10),a=node(0,-8),b=node(0,-2)
	const link=edge(a,b,1)
	const arms=[-1,1].map(side=>edge(node(side*3,0),node(side*9,0),2))
	const base=edge(node(-10,6),node(10,6),3)
	const [x,y]=xy(0,-10)
	masses.push({id:0,x,y,nodes:[start,a],holes:0})
	const runs=[]
	for(let u=-3;u<=3;u++)for(let v=-2;v<=2;v++){
		const [i,j]=xy(u,v)
		runs.push([j,i,i])
		im.v[j*64+i]=255
	}
	const [i,j]=xy(0,0)
	masses.push({id:1,x:i,y:j,nodes:[b,3,5],holes:0,runs})
	heads.push({id:0,x,y,staff:0,stems:[0]})
	const unexplained=edges.map(e=>({id:e.id,kind:'trăsătură',edges:[e.id],
		...([base,link].includes(e.id)?{class:'linie-suplimentară',ledgerHeads:[0]}:{})}))
	const r={frame,heads,unexplained,symbols:[],stems:[{id:0,heads:[0],headPoint:[x,y],staff:0}]}
	const input={relations:r,res:{graph:{nodes,edges,masses}}}
	const read=()=>candidates(input,im,{claims:[{head:0,stem:0,staff:0,adjacent:1,stroke:base,edge:base}]})
	assert.equal(read().length,1)
	edges[arms[1]].lineIds=[4]
	assert.equal(read().length,0)
	edges[arms[1]].lineIds=[2]
	masses[1].holes=1
	assert.equal(read().length,0)
	masses[1].holes=0
	for(const e of edges){
		const [u,v]=e.points[Math.floor(e.points.length/2)].map(Math.round)
		const k=v*64+u,ink=im.v[k]
		im.v[k]=0
		assert.equal(read().length,0)
		im.v[k]=ink
	}
	cases++
}
assert.equal(cases,24)
