'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-gap-ledger')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sign of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],staff=sign>0?0:1
	const xy=(u,v)=>d.map((a,i)=>32+a*u+n[i]*sign*v)
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const points=Array.from({length:9},(_,i)=>xy(i-4,6+lean*i))
	const nodes=[points[0],points.at(-1)].map(([x,y])=>({x,y,pixels:[[x,y]],degree:1,masses:[]}))
	for(const [x,y] of points)im.v[x+y*64]=1
	const r={frame:{d,n},signals:[],symbols:[],beams:[],
		unexplained:[{id:0,kind:'trăsătură',edges:[0]}],
		heads:[0,-8,8].map((u,id)=>({id,x:32+d[0]*u,y:32+d[1]*u,staff:id?1-staff:staff,stems:[id]})),
		stems:[0,1,2].map(id=>({id,staff,heads:[id],beams:[]})),
		staves:[-16,16].map((v,id)=>({id:id?1-staff:staff,U0:-100,U1:100,
			rows:[{a:32*(n[0]+n[1])+sign*v,b:0}]}))}
	const base={relations:r,res:{graph:{nodes,edges:[{id:0,a:0,b:1,points}]}}}
	const read=()=>review(base,im)
	if(lean===-1){
		assert.equal(read().claims.length,0)
		continue
	}
	const trial=read()
	assert.equal(trial.claims.length,1)
	const copy=project(base,trial)
	assert.deepEqual(copy.relations.unexplained[0].ledgerHeads,[0])
	assert.equal(r.unexplained[0].class,undefined)
	assert.throws(()=>project(copy,trial),/Stale/)
	r.stems.pop()
	assert.equal(read().claims.length,0)
	r.beams.push({id:0,stems:[0,1]})
	for(const s of r.stems)s.beams=[0]
	assert.equal(read().claims.length,1)
	nodes[0].degree=2
	assert.equal(read().claims.length,0)
	nodes[0].degree=1
	const [u,v]=points[4]
	im.v[u+64*v]=0
	assert.equal(read().claims.length,0)
}
