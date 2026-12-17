'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-ledger-branch')
function fixture(turn=false){
	const xy=([x,y])=>turn?[18-y,x]:[x,y]
	const points=[[8,4],[4,4],[12,4],[9,1],[8,6],[9,14]].map(xy)
	const nodes=points.map(([x,y],id)=>({id,x,y,pixels:[[x,y]],through:id?[]:[[0,1]],masses:[]}))
	const edges=[[0,1],[0,2],[0,3],[4,5]].map(([a,b],id)=>({a,b,id,lineIds:[id],points:[points[a],points[b]]}))
	const im={width:20,height:20,v:new Uint8Array(400).fill(255)}
	const [x,y]=xy([8,10])
	const frame=turn?{d:[0,1],n:[-1,0]}:{d:[1,0],n:[0,1]}
	const relations={frame,signals:[],symbols:[],links:{headStem:[{headId:1,stemId:2}]},
		staves:[{id:0,rows:[8,10,12,14,16].map(k=>({a:turn?k-18:k,b:0,lineIds:[]}))}],
		heads:[{id:1,staff:0,x,y,stems:[2],hollow:false,pos:1,duration:1}],
		stems:[{id:2,staff:0,heads:[1],lineIds:[3],beams:[1],headPoint:xy([8,10]),freePoint:points[5]}]}
	return [{relations,res:{graph:{nodes,edges,masses:[]}}},im]
}
for(const turn of [false,true]){
	const [input,im]=fixture(turn),r=input.relations
	const original=structuredClone(r.heads[0])
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert(ps[0].detached)
	apply(input,ps[0])
	assert.deepEqual(r.signals[0].prior.heads,[original])
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.heads[0].pos,null)
	assert.deepEqual(candidates(input,im),[])
}
for(const change of [
	({relations:r})=>r.links.headStem.pop(),
	({relations:r})=>r.stems[0].beams.pop(),
	({relations:r})=>r.staves[0].rows.push({a:5,b:0,lineIds:[]}),
	({relations:r})=>r.symbols.push({edges:[1]}),
	({res})=>res.graph.nodes[0].through.pop(),
	(_,im)=>im.v[4*im.width+8]=0
]){
	const [input,im]=fixture()
	change(input,im)
	assert.deepEqual(candidates(input,im),[])
}
