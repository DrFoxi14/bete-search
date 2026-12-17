'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-gap-contact')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],staff=sign>0?0:1
	const xy=(u,v)=>d.map((a,i)=>32+a*(u+lean*v)+n[i]*sign*v)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[[0,4],[0,0],[-4,0],[4,0],[0,-4]].map(([u,v],id)=>{
		const [x,y]=xy(u,v)
		return {id,x,y,pixels:[[x,y]],through:id===1?[[1,2]]:[]}
	})
	const edges=[[0,1],[1,2],[1,3],[1,4]].map(([a,b],id)=>{
		const points=Array.from({length:5},(_,i)=>['x','y'].map(k=>nodes[a][k]+i*(nodes[b][k]-nodes[a][k])/4))
		for(const [x,y] of points)im.v[x+y*64]=1
		return {id,a,b,lineIds:[id],points}
	})
	const [x,y]=xy(0,4)
	const r={frame:{d,n},heads:[{id:0,x,y,staff,stems:[0]}],beams:[],
		links:{headStem:[{headId:0,stemId:0,contact:'graph'}]},
		stems:[{id:0,staff,lineIds:[0],heads:[0],beams:[]}],
		staves:[0,10].map((v,id)=>({id:id?1-staff:staff,U0:-100,U1:100,
			rows:[{a:32*(n[0]+n[1])+sign*v,b:0,lineIds:id?[]:[1,2]}]}))}
	const base={relations:r,res:{graph:{nodes,edges},lines:edges}}
	assert.deepEqual(candidates(base,im).map(q=>q.staff),[1-staff])
	const reject=()=>assert.deepEqual(candidates(base,im),[])
	r.stems[0].lineIds.push(3)
	nodes[1].through.push([0,3])
	reject()
	r.stems[0].lineIds.pop()
	nodes[1].through=[]
	reject()
	nodes[1].through=[[1,2]]
	const [u,v]=edges[0].points[2]
	im.v[u+64*v]=0
	reject()
}
