'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-staff-chain')
const {sampled}=require('./anchor-cycle')
const {project}=require('./score-staff-chain')
const {render}=require('./score-staff-chain-ink')
const {walk}=require('./ink-side-walk')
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
	const start=node(0,-20),a=node(0,-12),b=node(0,-8),c=node(0,-2)
	const shaft=edge(start,a,1),next=edge(b,c,1)
	const unexplained=[]
	for(const [id,v] of [[0,-10],[1,0]]){
		const l=node(-3,v),z=node(3,v)
		const pair=[edge(l,node(-10,v),id+2),edge(z,node(10,v),id+2)]
		const runs=[]
		for(let j=v-2;j<=v+2;j++)for(let i=-3;i<=3;i++){
			const [x,y]=xy(i,j)
			im.v[y*64+x]=1
			runs.push([y,x,x])
		}
		const [x,y]=xy(0,v)
		masses.push({id,x,y,nodes:id?[l,z,c]:[l,z,a,b],through:[id?pair:[shaft,next]],runs})
		heads.push({id,x,y,staff:id,stems:[0]})
		if(!id)for(const e of pair)unexplained.push({id:e,kind:'trăsătură',edges:[e],touches:{heads:[0]}})
	}
	const rows=[0,5,10,15,20].map(v=>({a:32*(n[0]+n[1])+v*sign,b:0,lineIds:v?[]:[3]})).sort((a,b)=>a.a-b.a)
	const s={id:0,staff:0,heads:[0,1],beams:[1],lineIds:[1],headPoint:xy(0,-12),freePoint:xy(0,-20)}
	const r={frame,heads,stems:[s],staves:[{id:1,rows}],symbols:[],unexplained,
		links:{headStem:heads.map(h=>({headId:h.id,stemId:0}))}}
	const input={res:{graph:{nodes,edges,masses}},relations:r}
	const read=()=>candidates(input,im)
	const claims=read()
	assert.equal(claims.length,1)
	const view=project(input,{claims})
	assert(view.relations.heads.every(h=>h.staff===1))
	assert.equal(heads[0].staff,0)
	assert.throws(()=>project(view,{claims}),/Stale/)
	const ink=render(view,{claims},im)
	assert(ink.res.graph.edges.at(-1).points.every(([x,y])=>im.v[y*64+x]))
	assert.equal(ink.res.graph.edges.length,edges.length+1)
	const copy={...im,v:im.v.slice()}
	for(let i=-3;i<=3;i++){
		const [x,y]=xy(i,-9)
		copy.v[y*64+x]=0
	}
	assert.equal(walk(copy,xy(0,-12),xy(0,-8)),null)
	assert.equal(candidates(input,copy).length,0)
	masses[0].through=[]
	assert.equal(read().length,0)
	cases++
}
console.log({cases})
