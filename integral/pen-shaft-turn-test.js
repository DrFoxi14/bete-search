'use strict'
const assert=require('node:assert/strict')
const {partitions}=require('./score-ornament-voices')
const {candidates,apply}=require('./pen-shaft-turn')
function fixture(turn=false){
	const xy=([x,y])=>turn?[24-y,x]:[x,y]
	const ps=[[8,4],[8,9],[8,12],[4,15],[2,9],[16,5],[16,9],[17,11],[15,11],[3,4],[20,4]]
	const nodes=ps.map((p,id)=>{
		const [x,y]=xy(p)
		return {id,x,y,pixels:[[x,y]],through:[],masses:[]}
	})
	const edges=[]
	function edge(a,b,k){
		const [x,y]=ps[a],[u,v]=ps[b]
		edges.push({id:edges.length,a,b,lineIds:[k],points:[xy(ps[a]),xy([(x+u)/2,(y+v)/2]),xy(ps[b])]})
	}
	edge(0,1,7)
	edge(1,2,7)
	edge(2,3,8)
	edge(1,4,1)
	edge(5,6,9)
	edge(6,7,10)
	edge(6,8,11)
	edge(9,0,0)
	edge(5,10,0)
	// Separate attachment ports for the row and both arms.
	for(const i of [0,5]){
		const id=nodes.length
		nodes.push({...nodes[i],id,masses:[0]})
		const e=edges[i===0?7:8]
		if(i===0)e.b=id
		else e.a=id
		nodes[i].masses=[0]
	}
	nodes[1].through=[[0,1]]
	const frame=turn?{d:[0,1],n:[-1,0]}:{d:[1,0],n:[0,1]}
	const rows=[4,9,14].map((k,i)=>({a:turn?k-24:k,b:0,lineIds:[i]}))
	const stroke=(id,es)=>({id,edges:es,kind:'trăsătură',staves:[0],touches:{rows:[[0,1]]}})
	const relations={frame,staves:[{id:0,rows}],unexplained:[stroke(0,[0,1]),stroke(1,[2]),stroke(2,[4])],
		signals:[],symbols:[],heads:[],stems:[],links:{headStem:[]}}
	const masses=[{nodes:[0,5,11,12],through:[[7,8]],runs:[[4,8,16]]}]
	const im={width:25,height:25,v:new Uint8Array(625).fill(255)}
	return [{relations,res:{graph:{nodes,edges,masses}}},im]
}
for(const turn of [false,true]){
	const [input,im]=fixture(turn),ps=candidates(input,im)
	assert.equal(ps.length,1)
	apply(input,ps[0])
	assert.equal(input.relations.heads[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
}
for(const edit of [
	({res})=>res.graph.nodes[1].through=[],
	({res})=>res.graph.masses[0].through=[],
	({relations:r})=>r.symbols.push({edges:[2]}),
	(_,im)=>im.v[9*im.width+8]=0
]){
	const [input,im]=fixture()
	edit(input,im)
	assert.deepEqual(candidates(input,im),[])
}
const events=[1,4,4].map((n,id)=>({id,kind:'stem',ticks:String(n)}))
const run=blocks=>partitions(events,blocks,new Set([0]))
const [q]=run([0,1,2])
assert.equal(q.ticks,'4')
assert.equal(q.lanes,'o01')
assert.equal(q.anchors[0].performed,null)
assert.deepEqual(q.anchors[0].choices,[{voice:0,anchor:1},{voice:1,anchor:2}])
assert.deepEqual(run([0,0,2]),[])
assert.deepEqual(run([0,1,1]),[])
events[1].kind='rest'
assert.deepEqual(run([0,1,2])[0].anchors[0].choices,[{voice:1,anchor:2}])
events[2].kind='rest'
assert.deepEqual(run([0,1,2]),[])
{
	const [input]=fixture()
	const r=input.relations
	apply(input,{start:0,end:2,head:[4,15],shaft:[0,1],line:7,staff:0,flags:[8,9]})
	assert.deepEqual(r.signals.map(t=>[t.flags,t.items.map(i=>i.id)]),[[1,[8]],[2,[9]]])
	assert.deepEqual(r.signals[0].stems,r.signals[1].stems)
}
