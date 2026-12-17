'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-return-rail')
const {restDisputes}=require('./score-page-chains')
const {flagSync}=require('./score-flag-sync')
function fixture(turn=false){
	const xy=([x,y])=>turn?[22-y,x]:[x,y]
	const positions=[[5,6],[5,11],[5,16],[6,19],[7,16],[7,13],[6,20],
		[1,6],[9,6],[1,11],[9,11],[1,16],[9,16]]
	const nodes=positions.map((p,id)=>{
		const [x,y]=xy(p)
		return {id,x,y,masses:[],pixels:[[x,y]],through:[]}
	})
	const edges=[]
	function edge(a,b,k){
		edges.push({id:edges.length,a,b,lineIds:[k],points:[xy(positions[a]),xy(positions[b])]})
	}
	edge(0,1,6)
	edge(1,2,6)
	edge(2,3,6)
	edge(3,4,7)
	edge(4,5,7)
	edge(3,6,7)
	for(let j=0;j<3;j++){
		edge(j,7+2*j,j)
		edge(j===2?4:j,8+2*j,j)
	}
	nodes[0].through=[[6,7]]
	nodes[1].through=[[8,9]]
	nodes[3].through=[[3,5]]
	const stroke=(id,es)=>({id,edges:es,kind:'trăsătură',staves:[0],touches:{}})
	const staves=[{id:0,rows:[6,11,16].map((k,i)=>({a:turn?k-22:k,b:0,lineIds:[i]}))}]
	const relations={frame:turn?{d:[0,1],n:[-1,0]}:{d:[1,0],n:[0,1]},symbols:[],heads:[],stems:[],signals:[],
		links:{headStem:[]},unexplained:[stroke(0,[0,1,2]),stroke(1,[5,3,4])],staves}
	return [{relations,res:{graph:{nodes,edges}}},{width:24,height:24,v:new Uint8Array(576).fill(255)}]
}
for(const turn of [false,true]){
	const [input,im]=fixture(turn)
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	apply(input,ps[0])
	assert.deepEqual(candidates(input,im),[])
	assert.equal(input.relations.heads[0].duration,null)
}
for(const edit of [
	({res})=>res.graph.nodes[3].through=[],
	({res})=>res.graph.edges[11].lineIds=[],
	({relations:r})=>r.symbols.push({edges:[4]}),
	(_,im)=>im.v[16*im.width+5]=0
]){
	const [input,im]=fixture()
	edit(input,im)
	assert.deepEqual(candidates(input,im),[])
}
const m={unit:'1',vars:[{kind:'stem',ref:0,choices:[{flag:0},{flag:1}],retained:[0,1]},
	{kind:'rest',ref:1,choices:[{restUnits:2},{restUnits:4}],retained:[0,1]}]}
const sides=[0,1].map(id=>({ids:[id],bars:[2,3],events:[id],options:[{ticks:'4',picks:[0]},{ticks:'2',picks:[1]}],
	readings:[0,1].map(option=>({option,events:[{id,pick:option}]}))}))
sides[1].options[0].ticks='2'
sides[1].options[1].ticks='4'
const model={sides,parallel:[{ids:[0,1],ticks:['2','4']}]}
const r={signals:[{kind:'steag-ambiguu',stems:[0],flags:1,items:[{kind:'trăsătură',id:10}]}]}
const prior=structuredClone(model)
const [q]=flagSync(r,m,model).groups
assert.deepEqual(q.support,[{ticks:'2',witnesses:[[1],[0]]}])
assert.deepEqual(model,prior)
const reading={result:{witnesses:[{parts:[{index:1,readings:[{events:[{id:1,pick:0,ticks:'2'}]}]}]}]}}
assert.equal(restDisputes(r,m,reading).length,1)
r.signals.push({symbol:1,proof:{unique:true,proposed:true,peers:[{ticks:'4',from:'2'}]}})
assert.deepEqual(restDisputes(r,m,reading),[])
r.signals[1].proof.peers.push({ticks:'6',from:'2'})
assert.equal(restDisputes(r,m,reading).length,1)
r.signals.push({...r.signals[0],stems:[2]})
assert.equal(flagSync(r,m,model).groups.length,0)
