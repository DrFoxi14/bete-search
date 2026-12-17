'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-boundary-hook')
for(const sign of [1,-1])for(const bend of [0,1,-1])for(let turn=0;turn<4;turn++){
	const xy=([u,v])=>{
		let x=u*sign+bend*v,y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [16+x,16+y]
	}
	const pts=[[0,0],[0,1],[0,4],[4,2],[3,4],[5,4]].map(xy)
	const nodes=pts.map(([x,y],id)=>({id,x,y,through:id===4?[[4,5]]:[]}))
	const edges=[[0,1,[7,8]],[1,2,[7]],[1,3,[8]],[3,4,[8]],[4,2,[9]],[4,5,[9]]].map(([a,b,lineIds],id)=>({
		id,a,b,points:[pts[a],pts[b]],lineIds
	}))
	const im={width:32,v:new Uint8Array(32*32)}
	for(const [x,y] of pts)im.v[y*im.width+x]=1
	const stem={id:1,freePoint:pts[0],lineIds:[7],beams:[2,3]}
	const beams=[{id:2,lineIds:[8],stems:[1,4]},{id:3,lineIds:[9,10],stems:[1,6]}]
	const proof={beam:3,bar:0,line:10,stems:[1,6],exclusive:[6]}
	const input={res:{graph:{nodes,edges},lines:[{id:9,points:[pts[2],pts[4],pts[5]]}]},
		relations:{stems:[stem],beams,signals:[{source:'pen-boundary-beam',proof}]}}
	assert.deepEqual(candidates(input,im).map(q=>[q.stem,q.line,q.leaf]),[[1,9,5]])
	for(const change of [t=>t.res.graph.nodes[4].through=[],t=>t.res.graph.edges[3].lineIds=[],
		t=>t.relations.beams[0].stems=[1],t=>t.relations.signals[0].proof.line=9,
		t=>t.res.graph.edges.push({id:6,a:5,b:2,points:[],lineIds:[12]})]){
		const copy=structuredClone(input)
		change(copy)
		assert.equal(candidates(copy,im).length,0)
	}
}
