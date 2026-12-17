'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-tip-pair')
for(const sign of [1,-1])for(const bend of [0,1,-1])for(let turn=0;turn<4;turn++){
	const xy=([u,v])=>{
		let x=u*sign+bend*v,y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [16+x,16+y]
	}
	const pts=[[0,0],[0,2],[0,5],[1,0],[2,2],[1,3],[2,4]].map(xy)
	const nodes=pts.map(([x,y],id)=>({id,x,y,masses:[0,3].includes(id)?[0]:[],through:id===1?[[0,1]]:[]}))
	const edges=[[0,1,7],[1,2,7],[3,4,8],[1,5,9],[5,6,9]].map(([a,b,line],id)=>({
		id,a,b,points:[pts[a],pts[b]],lineIds:[line]
	}))
	const masses=[{id:0,nodes:[0,3],runs:[0,3].map(i=>[pts[i][1],pts[i][0],pts[i][0]])}]
	const im={width:32,v:new Uint8Array(32*32)}
	for(const [x,y] of pts)im.v[y*im.width+x]=1
	const stem={id:1,heads:[4],freePoint:pts[0],lineIds:[7],beamCount:1,alternatives:[{beamCount:0}]}
	const unexplained=[2,3,4].map(id=>({kind:'trăsătură',id,edges:[id]}))
	const input={res:{graph:{nodes,edges,masses}},relations:{stems:[stem],unexplained,signals:[]}}
	assert.deepEqual(candidates(input,im).map(q=>[q.stem,q.outer,q.inner]),[[1,2,[3,4]]])
	for(const change of [g=>g.nodes[1].through=[],g=>g.masses[0].nodes=[0],g=>g.edges[4].lineIds=[11],
		g=>g.edges.push({id:5,a:4,b:2,points:[],lineIds:[12]})]){
		const copy=structuredClone(input)
		change(copy.res.graph)
		assert.equal(candidates(copy,im).length,0)
	}
	stem.alternatives=[]
	assert.equal(candidates(input,im).length,0)
	stem.beamCount=0
	input.relations.signals.push({items:[{kind:'trăsătură',id:2}]})
	assert.equal(candidates(input,im).length,0)
}
