'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-sign-lanes')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(u,v)=>({x:24+u*d[0]+v*n[0],y:24+u*d[1]+v*n[1]})
	const staff=(id,a)=>({id,rows:[a,a+6].map(v=>({a:24*(n[0]+n[1])+v,b:0}))})
	const bar=u=>({staves:[0],U:u+24*(d[0]+d[1])})
	const im={width:49,height:49,v:new Uint8Array(49*49)}
	const nodes=[-2,2].map((v,id)=>({id,kind:'junction',...pt(0,v)}))
	const points=[-2,-1,0,1,2].map(v=>{
		const {x,y}=pt(0,v)
		im.v[x+y*49]=1
		return [x,y]
	})
	const graph={nodes,edges:[{a:0,b:1,points}]}
	const prior={id:0,staff:0,stems:[],...pt(-10,0)}
	const h={id:1,staff:0,stems:[2],...pt(10,0)}
	const sign={id:3,staff:0,kind:'diez',edges:[0]}
	const r={frame:{d,n},staves:[staff(0,-3)],heads:[prior,h],stems:[{id:2,heads:[1],staff:0}],
		barlines:[],symbols:[sign],links:{accidentalHead:[]}}
	const input={relations:r,res:{graph}}
	const run=(delta={})=>review({...input,relations:{...r,...delta}},im).claims.map(q=>q.head)
	assert.deepEqual(run(),[1])
	assert.deepEqual(run({heads:[h]}),[])
	assert.deepEqual(run({heads:[h],barlines:[bar(-9),bar(-9)]}),[])
	assert.deepEqual(run({heads:[h],barlines:[bar(-9),bar(-6)]}),[1])
	assert.deepEqual(run({barlines:[bar(4)]}),[])
	assert.deepEqual(run({keyFragments:[{members:[{symbol:3}]}]}),[])
	assert.deepEqual(run({heads:[prior,h,{...h,id:2,...pt(0,6)}]}),[1])
	assert.deepEqual(run({heads:[prior,h,{...h,id:2,...pt(0,1)}]}),[])
	assert.deepEqual(run({staves:[{id:0,rows:staff(0,-3).rows.reverse()}]}),[])
	const adj={staves:[staff(1,-16),staff(0,8)],symbols:[{...sign,staff:1}]}
	assert.deepEqual(run(adj),[1])
	assert.deepEqual(run({...adj,staves:adj.staves.concat(staff(2,-3))}),[])
	const alt={...input,relations:{...r,...adj}},trial=review(alt,im)
	const next=project(alt,trial)
	assert.equal(next.relations.symbols[0].staff,0)
	assert.equal(alt.relations.symbols[0].staff,1)
	assert.throws(()=>project(next,trial))
	// The first note may be preceded by an aligned, repeated prefix.
	const staves=[staff(1,-16),staff(0,-3),staff(2,10)]
	const markers=[1,2].map((id,i)=>{
		const {x,y}=pt(-8,i?10:-16)
		im.v[x+y*im.width]=1
		nodes.push({id:nodes.length,kind:"end",x,y})
		graph.edges.push({a:nodes.length-1,b:nodes.length-1,points:[[x,y]]})
		return {id,staff:id,kind:'diez',edges:[id]}
	})
	const keyFragments=markers.map(({id})=>({staff:id,peers:[3-id],
		members:[{symbol:id,rim:[id],left:bar(-9).U,right:bar(-7).U}]}))
	const opening={staves,symbols:[sign,...markers],heads:[h],keyFragments}
	assert.deepEqual(run(opening),[1])
	assert.deepEqual(run({...opening,staves:[staves[1],staves[0],staves[2]]}),[])
	assert.deepEqual(run({...opening,barlines:[bar(4)]}),[])
	assert.deepEqual(run({...opening,keyFragments:[keyFragments[0]]}),[])
	assert.deepEqual(run({...opening,keyFragments:[keyFragments[0],{...keyFragments[1],peers:[]}]}),[])
	const member=keyFragments[1].members[0]
	for(const [left,right] of [[-5,-3],[-9,1]]){
		const shifted={...keyFragments[1],members:[{...member,left:bar(left).U,right:bar(right).U}]}
		assert.deepEqual(run({...opening,keyFragments:[keyFragments[0],shifted]}),[])
	}
	const [[x,y]]=graph.edges[1].points
	im.v[x+y*im.width]=0
	assert.deepEqual(run(opening),[])
	im.v[24*49+24]=0
	assert.deepEqual(run(),[])
}
console.log('Ownership order, intervening voices, bar windows and staff adjacency OK')
