'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-gap-stack')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],staff=sign>0?0:1
	const xy=(u,v)=>d.map((a,i)=>32+a*(u+lean*v/4)+n[i]*sign*v)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const edges=[],nodes=[]
	for(const v of [4,8]){
		const points=Array.from({length:13},(_,i)=>xy(i-6,v))
		const a=nodes.length
		for(const [x,y] of [points[0],points.at(-1)])nodes.push({x,y,pixels:[[x,y]]})
		for(const [x,y] of points)im.v[x+y*64]=1
		edges.push({id:edges.length,a,b:a+1,points})
	}
	const r={frame:{d,n},symbols:[],unexplained:[],
		heads:[0,1,2].map(id=>({id,x:32,y:32,staff:id?1-staff:staff,stems:[id]})),
		stems:[0,1,2].map(id=>({id,staff,heads:[id]}))}
	const base={relations:r,res:{graph:{nodes,edges}}}
	const ledger={claims:[0,1].map(edge=>({head:0,stem:0,staff,adjacent:1-staff,stroke:edge,edge,sides:[[1],[2]]}))}
	const read=()=>candidates(base,im,ledger)
	assert.deepEqual(read().map(q=>q.staff),[1-staff])
	const [u,v]=edges[0].points[6]
	im.v[u+64*v]=0
	assert.equal(read().length,0)
	im.v[u+64*v]=1
	r.heads[1].staff=staff
	assert.equal(read().length,0)
	r.heads[1].staff=1-staff
	ledger.claims.pop()
	assert.equal(read().length,0)
}
