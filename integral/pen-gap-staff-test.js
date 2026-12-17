'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-gap-staff')
const {project}=require('./score-gap-staff')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],staff=sign>0?0:1
	const xy=v=>d.map((a,i)=>32+a*lean*v+n[i]*sign*v)
	const points=Array.from({length:15},(_,i)=>xy(i-8))
	const nodes=[xy(-8),xy(6)].map(([x,y],id)=>({x,y,id,degree:1,masses:[],pixels:[[x,y]]}))
	const edges=[{id:0,a:0,b:1,points,lineIds:[1]}]
	const im={width:64,height:64,v:new Uint8Array(4096)}
	for(const [x,y] of points)im.v[x+y*64]=1
	const [x,y]=xy(8)
	const r={frame:{d,n},heads:[{id:0,x,y,staff,stems:[0]}],beams:[],unexplained:[],
		links:{headStem:[{headId:0,stemId:0}]},
		stems:[{id:0,staff,freePoint:xy(-8),headPoint:xy(6),lineIds:[1],heads:[0],beams:[]}],
		staves:[-12,12].map((v,id)=>({id,U0:-100,U1:100,rows:[{a:32*(n[0]+n[1])+v,b:0}]})),
		signals:[{kind:'portativ-ambiguu',incidence:{rows:[]},staves:[0,1],heads:[0],stems:[0],
			given:{staff},alternatives:[{staff:1-staff}]}]}
	const base={relations:r,res:{graph:{nodes,edges},lines:[{id:1,points}]}}
	const claims=candidates(base,im)
	assert.deepEqual(claims.map(q=>q.staff),[1-staff])
	const copy=project(base,{claims})
	assert.equal(copy.relations.heads[0].staff,1-staff)
	assert.equal(r.heads[0].staff,staff)
	assert.throws(()=>project(copy,{claims}),/Stale/)
	const reject=()=>assert.deepEqual(candidates(base,im),[])
	nodes[0].degree=2
	reject()
	nodes[0].degree=1
	r.signals[0].incidence.rows=[1]
	reject()
	r.signals[0].incidence.rows=[]
	im.v[32+32*64]=0
	reject()
	im.v[32+32*64]=1
	r.signals[0].alternatives=[]
	reject()
}
