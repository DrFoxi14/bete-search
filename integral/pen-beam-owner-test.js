'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-beam-owner')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],staff=sign>0?0:1
	const xy=(u,v)=>d.map((a,i)=>32+a*(u+lean*v)+n[i]*sign*v)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[[-6,1],[-2,1],[2,1],[6,1],[0,-6],[8,-6]].map(([u,v],id)=>{
		const [x,y]=xy(u,v)
		return {id,x,y,pixels:[[x,y]]}
	})
	const edges=[[0,1],[2,3],[4,5]].map(([a,b],id)=>{
		const size=id===2?8:4
		const points=Array.from({length:size+1},(_,i)=>['x','y'].map(k=>nodes[a][k]+i*(nodes[b][k]-nodes[a][k])/size))
		for(const [x,y] of points)im.v[x+y*64]=1
		return {id,a,b,lineIds:[id],points}
	})
	const r={frame:{d,n},heads:[0,1].map(id=>({id,x:32+8*id*d[0],y:32+8*id*d[1],staff:id?1-staff:staff,stems:[id]})),
		unexplained:[0,1].map(id=>({id,edges:[id],ledgerHeads:[0]})),
		stems:[0,1].map(id=>({id,heads:[id],staff,beams:[0],freePoint:xy(8*id,-6)})),
		beams:[{id:0,stems:[0,1],lineIds:[2]}],
		staves:[-10,10].map((v,id)=>({id:id?1-staff:staff,U0:-100,U1:100,
			rows:[{a:32*(n[0]+n[1])+sign*v,b:0}]}))}
	const base={relations:r,res:{graph:{nodes,edges,masses:[{x:32,y:32,nodes:[1,2]}]}}}
	assert.deepEqual(candidates(base,im).map(q=>q.staff),[1-staff])
	const reject=()=>assert.deepEqual(candidates(base,im),[])
	for(const e of edges){
		const [u,v]=e.points[2]
		im.v[u+64*v]=0
		reject()
		im.v[u+64*v]=1
	}
	r.heads[1].staff=staff
	reject()
	r.heads[1].staff=1-staff
	base.res.graph.masses[0].nodes=[1]
	reject()
}
