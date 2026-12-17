'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rest-assembly')
function fixture(turn=false){
	const xy=([x,y])=>turn?[24-y,x]:[x,y]
	const points=[[11,4],[9,3],[13,3],[11,8],[6,8],[18,8],[10,12],[13,12],
		[13,16],[7,16],[20,16],[20,12],[6,12],[2,12],[5,11]].map(xy)
	const nodes=points.map(([x,y],id)=>({id,x,y,pixels:[[x,y]],through:[],masses:[]}))
	const edges=[]
	function edge(a,b,line){
		edges.push({a,b,id:edges.length,lineIds:[line],points:[points[a],points[b]]})
	}
	edge(0,1,7)
	edge(0,2,7)
	edge(0,3,7)
	edge(3,4,1)
	edge(3,5,1)
	edge(3,6,7)
	edge(6,7,2)
	edge(7,8,7)
	edge(8,9,3)
	edge(8,10,3)
	edge(7,11,2)
	edge(6,12,2)
	edge(12,13,2)
	edge(12,14,9)
	nodes[3].through=[[2,5],[3,4]]
	nodes[6].through=[[5,6]]
	nodes[8].through=[[8,9]]
	nodes[12].through=[[11,12]]
	for(const n of nodes)n.degree=edges.filter(e=>e.a===n.id||e.b===n.id).length
	const frame=turn?{d:[0,1],n:[-1,0]}:{d:[1,0],n:[0,1]}
	const rows=[4,8,12,16,20].map((k,i)=>({a:turn?k-24:k,b:0,lineIds:[i]}))
	const relations={frame,staves:[{id:0,rows}],unexplained:[],signals:[],symbols:[],stems:[],beams:[],barlines:[]}
	const im={width:25,height:25,v:new Uint8Array(625).fill(255)}
	return [{relations,res:{graph:{nodes,edges,masses:[]}}},im]
}
for(const turn of [false,true]){
	const [input,im]=fixture(turn),before=structuredClone(input)
	const ps=candidates(input,im)
	assert.deepEqual(input,before)
	assert.deepEqual(ps.map(q=>q.kind),['pauză-pătrime','pauză-doime'])
	for(const p of ps)apply(input,p)
	assert(input.relations.symbols.every(t=>t.hypothesis&&t.duration===null))
	assert.deepEqual(candidates(input,im),[])
}
for(const change of [
	({res})=>res.graph.nodes[6].through=[],
	({relations:r})=>r.symbols.push({edges:[7]}),
	({relations:r})=>r.stems.push({lineIds:[7]}),
	({relations:r})=>r.staves[0].rows[3].lineIds=[],
	(_,im)=>im.v[8*im.width+11]=0
]){
	const [input,im]=fixture()
	change(input,im)
	assert.deepEqual(candidates(input,im),[])
}
{
	const [input,im]=fixture()
	input.res.graph.nodes[12].through=[]
	assert.deepEqual(candidates(input,im).map(p=>p.kind),['pauză-pătrime'])
}
