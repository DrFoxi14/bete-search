'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-isolated-owner')
const {project}=require('./score-isolated-owner')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((a,i)=>32+a*(u+lean*Math.floor(v/3))+n[i]*v*sign)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const index=([x,y])=>x+y*64
	const points=Array.from({length:7},(_,i)=>xy(0,i))
	for(const p of points)im.v[index(p)]=1
	const [x,y]=xy(0,0)
	const r={frame,heads:[{id:1,x,y,staff:0,stems:[2]}],signals:[],beams:[],unexplained:[],
		links:{headStem:[{headId:1,stemId:2}],accidentalHead:[]},
		stems:[{id:2,heads:[1],staff:1,lineIds:[0],beams:[],headPoint:xy(0,0),freePoint:xy(0,6)}],
		staves:[-10,10].map((v,id)=>({id,U0:-100,U1:100,rows:[{a:32*(n[0]+n[1])+sign*v,b:0,lineIds:[id+1]}]}))}
	const base={relations:r,res:{lines:[],graph:{edges:[{id:0,lineIds:[0],points}]}}}
	const read=()=>candidates(base,im)
	const claims=read()
	assert.equal(claims.length,1)
	const view=project(base,{claims})
	assert.equal(view.relations.heads.length,0)
	assert.deepEqual(view.relations.signals[0].prior.heads,r.heads)
	assert.throws(()=>project(view,{claims}),/Stale/)
	r.unexplained.push({ledgerHeads:[1]})
	assert.equal(read().length,0)
	r.unexplained=[]
	r.stems[0].staff=0
	assert.equal(read().length,0)
	r.stems[0].staff=1
	for(let i=7;i<=10;i++)im.v[index(xy(0,i))]=1
	assert.equal(read().length,0)
	for(let i=7;i<=10;i++)im.v[index(xy(0,i))]=0
	const ring=(i,j)=>[x+i*d[0]+j*n[0],y+i*d[1]+j*n[1]]
	;[r.heads[0].x,r.heads[0].y]=ring(2,0)
	for(let i=1;i<=3;i++)for(let j=-1;j<=1;j++)if(i!==2||j)im.v[index(ring(i,j))]=1
	assert.equal(read().length,1)
	im.v[index(ring(3,0))]=0
	assert.equal(read().length,0)
}
