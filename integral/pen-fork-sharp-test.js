'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-fork-sharp')
const {sampled}=require('./anchor-cycle')
for(const sign of [-1,1])for(const bend of [-1,0,1])for(let turn=0;turn<4;turn++){
	const xy=([u,v])=>{
		let x=u*sign+bend*v,y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [32+x,32+y]
	}
	const pts=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-5],[-5,-2],[2,-5],[5,-2],[2,5],[5,2],[-2,5]].map(xy)
	const nodes=pts.map(([x,y],id)=>({id,x,y,pixels:[[x,y]]}))
	const edges=[[0,1],[1,2],[2,3],[3,0],[0,4],[0,5],[1,6],[1,7],[2,8],[2,9],[3,10]]
		.map(([a,b],id)=>({a,b,id,points:[pts[a],pts[b]]}))
	const im={width:64,height:64,v:new Uint8Array(64*64)}
	for(const e of edges)for(const [x,y] of sampled(e).points)im.v[Math.round(x)+64*Math.round(y)]=1
	const origin=xy([0,0]),d=xy([1,0]).map(i=>i-32)
	let n=[0,1]
	for(let i=0;i<turn;i++)n=[-n[1],n[0]]
	const rows=[-6,6].map(v=>({a:origin[0]*n[0]+origin[1]*n[1]+v,b:0}))
	const heads=[0,8].map((v,id)=>{
		const [x,y]=xy([16,v])
		return {id,x,y,staff:1,stems:[3]}
	})
	const input={res:{graph:{nodes,edges,faces:[{id:0,boundary:{edges:[0,1,2,3]}}]}},
		relations:{frame:{d,n},heads,stems:[{id:3,staff:1,heads:[0,1]}],staves:[{id:1,rows}],barlines:[],symbols:[],links:{accidentalHead:[]}}}
	const trial=review(input,im)
	assert.deepEqual(trial.claims.map(q=>q.head),[0])
	assert.equal(project(input,trial).relations.symbols[0].kind,'diez')
	assert.equal(input.relations.symbols.length,0)
	for(const change of [t=>t.res.graph.faces[0].boundary.edges.pop(),t=>t.relations.links.accidentalHead.push({head:0}),
		t=>t.relations.symbols.push({edges:[1]}),t=>Object.assign(t.relations.heads[1],{x:heads[0].x,y:heads[0].y}),
		t=>t.relations.barlines.push({U:d[0]*32+d[1]*32+9,staves:[1]}),t=>t.relations.frame.d=d.map(x=>-x)]){
		const copy=structuredClone(input)
		change(copy)
		assert.equal(review(copy,im).claims.length,0)
	}
}
