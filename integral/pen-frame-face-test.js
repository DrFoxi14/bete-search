'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-frame-face')
const {sampled}=require('./anchor-cycle')
for(const sign of [-1,1])for(const bend of [-1,0,1])for(let turn=0;turn<4;turn++){
	const xy=([u,v])=>{
		let x=u*sign,y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [16+x,16+y]
	}
	const pts=[[0,-5],[bend,0],[0,5],[-6,5],[-6,-5]].map(xy)
	const nodes=pts.map(([x,y],id)=>({id,x,y}))
	const edges=[[0,1,7],[1,2,7],[2,3,4],[3,4,9],[4,0,2]].map(([a,b,line],id)=>({
		id,a,b,points:[pts[a],pts[b]],lineIds:[line]
	}))
	const faces=[{id:0,boundary:{edges:edges.map(e=>e.id)}}]
	const im={width:32,v:new Uint8Array(32*32)}
	for(const e of edges)for(const [x,y] of sampled(e).points)im.v[Math.round(x)+32*Math.round(y)]=1
	const stem={id:1,staff:0,heads:[4],headPoint:pts[2],lineIds:[7],beams:[],beamCount:0}
	const signals=[{kind:'poziție-contradictorie',stems:[1],heads:[4]}]
	const heads=[{id:4,staff:0,hollow:true,stems:[1]},{...nodes[3],id:5,staff:0}]
	const d=xy([sign,0]).map(i=>i-16)
	const input={res:{graph:{nodes,edges,faces}},relations:{heads,stems:[stem],beams:[],barlines:[],symbols:[],
		unexplained:[],links:{accidentalHead:[]},signals,frame:{d},staves:[{id:0,rows:[2,3,4].map(i=>({lineIds:[i]}))}]}}
	assert.deepEqual(candidates(input,im).map(q=>q.edges),[[0,1]])
	for(const change of [t=>t.res.graph.faces[0].boundary.edges.pop(),t=>t.res.graph.edges[1].lineIds=[],
		t=>t.relations.heads[0].hollow=false,t=>t.relations.stems[0].beams.push(3),t=>t.relations.signals=[],
		t=>t.relations.heads.push({id:9,staff:0,x:16+6*sign*d[0],y:16+6*sign*d[1]}),
		t=>t.relations.links.accidentalHead.push({head:4,symbol:7})]){
		const copy=structuredClone(input)
		change(copy)
		assert.equal(candidates(copy,im).length,0)
	}
}
