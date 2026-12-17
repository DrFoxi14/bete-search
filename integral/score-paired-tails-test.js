'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-paired-tails')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(a,b)=>d.map((v,i)=>6+a*v+b*n[i])
	const im={width:13,height:13,v:new Uint8Array(169)}
	const index=([x,y])=>x+y*im.width
	const nodes=[[-1,-4],[-2,-1],[2,1],[1,4],[0,-1]].map(([u,v],id)=>{
		const [x,y]=pt(u,v)
		return {id,x,y,kind:id===0||id===3||id===4?'end':'junction',pixels:[[x,y]]}
	})
	const edges=[[0,1],[2,1],[2,3],[1,4]].map(([a,b],id)=>{
		const points=([[[-1,-4],[-2,-3],[-1,-2],[-2,-1]],[[2,1],[1,0],[0,0],[-1,0],[-2,-1]],
			[[2,1],[1,2],[2,3],[1,4]],[[-2,-1],[-1,-1],[0,-1]]][id]).map(([u,v])=>pt(u,v))
		for(const p of points)im.v[index(p)]=1
		return {id,a,b,points}
	})
	const symbol={id:2,kind:'becar-sau-diez',staff:0,edges:[0,1,2],masses:[]}
	const relations={frame:{d,n},symbols:[symbol],heads:[{id:7,staff:0}],links:{accidentalHead:[{symbol:2,head:7}]}}
	const input={relations,res:{graph:{nodes,edges:edges.slice(0,3),masses:[]}}}
	const trial=review(input,im)
	assert.deepEqual(trial.claims[0].path,[1])
	const overlay=project(input,trial)
	assert.equal(overlay.relations.symbols[0].kind,'becar')
	assert.equal(symbol.kind,'becar-sau-diez')
	assert.throws(()=>project(overlay,trial))
	const abstains=()=>assert.deepEqual(review(input,im).claims,[])
	symbol.edges=[0,2]
	abstains()
	input.res.graph.edges=edges
	symbol.edges=[0,1,2]
	abstains()
	symbol.edges=[0,1,2,3]
	abstains()
	symbol.edges=[0,1,2]
	input.res.graph.edges=edges.slice(0,3)
	nodes[0].kind='junction'
	abstains()
	nodes[0].kind='end'
	im.v[index(pt(0,0))]=0
	abstains()
}
