'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-repeated-loop')
const {sampled}=require('./anchor-cycle')
for(const sign of [-1,1])for(const bend of [-1,0,1])for(let turn=0;turn<4;turn++){
	const nodes=[],edges=[],masses=[],staves=[],heads=[],stems=[]
	for(const id of [0,1]){
		const xy=(u,v)=>{
			let x=sign*u+bend*v,y=(id?1:-1)*(10+v)
			for(let i=0;i<turn;i++)[x,y]=[-y,x]
			return [32+x,32+y]
		}
		const base=nodes.length
		for(const [i,[x,y]] of [xy(0,0),xy(-6,0),xy(0,6),xy(-2,6),xy(-4,6)].entries()){
			nodes.push({id:base+i,x,y,masses:i===2||i===3?[id]:[]})
		}
		function add(a,b,line,via=[]){
			const pt=i=>[nodes[base+i].x,nodes[base+i].y]
			edges.push({id:edges.length,a:base+a,b:base+b,lineIds:[line],points:[pt(a),...via,pt(b)]})
		}
		add(0,1,id)
		add(0,1,6+id,[xy(-3,2)])
		add(0,2,8+id)
		add(3,4,10+id)
		masses.push({id,nodes:[base+2,base+3]})
		staves.push({id,rows:[{lineIds:[id]}]})
		heads.push({id,staff:id,stems:[id],hollow:true})
		stems.push({id,staff:id,heads:[id],lineIds:[8+id],headPoint:xy(0,0),freePoint:xy(0,6),beams:[],beamCount:0})
	}
	const im={width:64,v:new Uint8Array(64*64)}
	for(const e of edges)for(const [x,y] of sampled(e).points)im.v[Math.round(x)+64*Math.round(y)]=1
	const input={res:{graph:{nodes,edges,masses}},relations:{heads,stems,staves,unexplained:[],signals:[],links:{accidentalHead:[]}}}
	assert.equal(candidates(input,im).length,2)
	for(const change of [t=>t.relations.heads[0].hollow=false,t=>t.relations.stems.pop(),
		t=>t.res.graph.masses[0].nodes.pop(),t=>t.res.graph.edges[1].b=3,
		t=>t.relations.stems[0].beams.push(4),t=>t.relations.signals.push({heads:[0]}),
		t=>t.relations.links.accidentalHead.push({head:0,symbol:7}),t=>t.relations.staves[0].rows=[]]){
		const copy=structuredClone(input)
		change(copy)
		assert.equal(candidates(copy,im).length,0)
	}
}
