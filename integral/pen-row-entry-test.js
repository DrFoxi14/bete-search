'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-row-entry')
const {project}=require('./score-gap-staff')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],staff=sign>0?0:1
	const xy=(u,v)=>d.map((a,i)=>32+a*(u+lean*v)+n[i]*sign*v)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[[0,-4],[0,0],[0,4],[-4,0],[4,0]].map(([u,v],id)=>{
		const [x,y]=xy(u,v)
		return {id,x,y,masses:[],pixels:[[x,y]],through:id===1?[[0,1],[2,3]]:[]}
	})
	const edges=[[0,1],[1,2],[3,1],[1,4]].map(([a,b],id)=>{
		const points=Array.from({length:5},(_,i)=>['x','y'].map(k=>nodes[a][k]+i*(nodes[b][k]-nodes[a][k])/4))
		for(const [x,y] of points)im.v[x+y*64]=1
		return {id,a,b,lineIds:[id<2?0:1],points}
	})
	const [x,y]=xy(0,-8)
	const r={frame:{d,n},heads:[{id:0,x,y,staff,stems:[0]}],unexplained:[],
		links:{headStem:[{headId:0,stemId:0}]},
		stems:[{id:0,staff:1-staff,freePoint:xy(0,4),headPoint:xy(0,-4),lineIds:[0],heads:[0]}],
		staves:[-12,0].map((v,id)=>({id:id?1-staff:staff,U0:-100,U1:100,
			rows:[{a:32*(n[0]+n[1])+sign*v,b:0,lineIds:[id]}]})),
		signals:[{kind:'cap-prin-gol',heads:[0],stems:[0]}]}
	const base={relations:r,res:{graph:{nodes,edges}}}
	base.res.lines=[0,1].map(id=>({id,points:edges.filter(e=>e.lineIds[0]===id).flatMap(e=>e.points)}))
	const claims=candidates(base,im)
	assert.deepEqual(claims.map(q=>q.staff),[1-staff])
	const copy=project(base,{claims},'entry')
	assert.equal(copy.relations.heads[0].staff,1-staff)
	assert.equal(r.heads[0].staff,staff)
	assert.throws(()=>project(copy,{claims},'entry'),/Stale/)
	const reject=()=>assert.deepEqual(candidates(base,im),[])
	nodes[0].masses=[1]
	reject()
	nodes[0].masses=[]
	nodes[1].through=[[0,2],[1,3]]
	reject()
	nodes[1].through=[[0,1],[2,3]]
	for(const e of edges){
		const [u,v]=e.points[2]
		im.v[u+64*v]=0
		reject()
		im.v[u+64*v]=1
	}
	r.signals=[]
	reject()
}
