'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-crossed-fill')
const {project}=require('./score-crossed-fill')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((a,i)=>32+a*(u+lean*v)+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[[0,0],[0,4],[0,-4],[-4,0],[4,0]].map(([u,v],id)=>{
		const [x,y]=xy(u,v)
		return {id,x,y,pixels:[[x,y]]}
	})
	const edges=[1,2,3,4].map((b,id)=>{
		const points=Array.from({length:5},(_,i)=>['x','y'].map(k=>32+i*(nodes[b][k]-32)/4))
		for(const [x,y] of points)im.v[x+y*64]=1
		return {id,a:0,b,lineIds:[id<2?0:1],points}
	})
	const lines=[0,1].map(id=>({id,points:edges.filter(e=>e.lineIds[0]===id).flatMap(e=>e.points)}))
	const masses=[{id:0,x:32,y:32,nodes:[0],through:[[0,1],[2,3]]}]
	const heads=[0,1].map(id=>({id,x:32+id,y:32,hollow:Boolean(id),staff:0,stems:[0]}))
	const r={frame,heads,stems:[{id:0,heads:[0,1],headPoint:xy(0,0),freePoint:xy(0,4),staff:0,beams:[],lineIds:[0]}],
		staves:[{rows:[{lineIds:[2]}]}],signals:[],unexplained:[],
		links:{accidentalHead:[],headStem:heads.map(h=>({headId:h.id,stemId:0}))}}
	const base={relations:r,res:{lines,graph:{nodes,edges,masses}}}
	const read=()=>candidates(base,im)
	const claims=read()
	assert.equal(claims.length,1)
	const view=project(base,{claims})
	assert.equal(view.relations.heads.length,0)
	assert.deepEqual(view.relations.signals[0].prior.heads,heads)
	assert.throws(()=>project(view,{claims}),/Stale/)
	heads[1].hollow=false
	assert.equal(read().length,0)
	heads[1].hollow=true
	r.staves[0].rows[0].lineIds=[1]
	assert.equal(read().length,0)
	r.staves[0].rows[0].lineIds=[2]
	for(const e of edges){
		const [x,y]=e.points[2]
		im.v[x+y*64]=0
		assert.equal(read().length,0)
		im.v[x+y*64]=1
	}
}
