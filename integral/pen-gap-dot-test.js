'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-gap-dot')
const {project}=require('./score-gap-dot')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const offset of [-2,0,2]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((a,i)=>32+a*u+n[i]*sign*v)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const masses=[0,5].map((u,id)=>{
		const [x,y]=xy(u,id?offset:0)
		im.v[x+y*64]=1
		return {id,x,y,nodes:[id],holes:0,runs:[[y,x,x]]}
	})
	const nodes=[{degree:1},{degree:0}]
	const staves=[-8,8].map((v,id)=>({id,U0:-100,U1:100,rows:[{a:32*(n[0]+n[1])+sign*v,b:0}]}))
	const r={frame,staves,symbols:[],barlines:[],heads:[{id:0,x:32,y:32,staff:0,stems:[0]}],
		stems:[{id:0,heads:[0],staff:0}],
		signals:[{kind:'portativ-ambiguu',heads:[0],stems:[0],staves:[0,1],incidence:{rows:[[0,0]]}}]}
	const base={relations:r,res:{graph:{nodes,masses}}}
	const read=()=>candidates(base,im)
	const claims=read()
	assert.equal(claims.length,1)
	const view=project(base,{claims})
	assert.equal(view.relations.signals.at(-1).dots,1)
	assert.equal(r.signals.length,1)
	assert.throws(()=>project(view,{claims}),/Stale/)
	const [x,y]=xy(3,0)
	r.barlines.push({U:x*d[0]+y*d[1],staves:[0]})
	assert.equal(read().length,0)
	r.barlines=[]
	r.heads.push({id:1,x,y,staff:0})
	assert.equal(read().length,0)
	r.heads.pop()
	nodes[1].degree=1
	assert.equal(read().length,0)
	nodes[1].degree=0
	staves.push({id:2,U0:-100,U1:100,rows:[{a:32*(n[0]+n[1]),b:0}]})
	assert.equal(read().length,0)
}
