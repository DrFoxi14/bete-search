'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-return-mass')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const crossing of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const nodes=[],edges=[]
	function node(x,y){
		const [a,b]=point([x,y])
		nodes.push({id:nodes.length,x:a,y:b,pixels:[[a,b]],masses:[],through:[]})
		return nodes.at(-1).id
	}
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		return e.id
	}
	const tip=node(19,11),a=node(18,19),base=node(18,25),v=node(25,17)
	nodes[v].masses=[0]
	add(tip,a,0)
	add(a,base,0)
	add(a,node(5,19),1)
	add(a,node(33,19),1)
	add(tip,v,2)
	add(node(14,32),node(9,37),3)
	nodes[a].through=broken?[[2,3]]:[[0,1],[2,3]]
	const lines=Array.from({length:4},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const frame={d:[[1,0],[0,1],[-1,0],[0,-1]][turn],n:[[0,1],[-1,0],[0,-1],[1,0]][turn]}
	const stroke=(id,es,rows)=>({id,kind:'trăsătură',staves:[0],edges:es,touches:{heads:[],stems:[],rows:rows.map(k=>[0,k])}})
	const relations={frame,staves:[{id:0,rows:[{lineIds:[1]},{lineIds:[]},{lineIds:[]}]}],
		symbols:[],unexplained:[stroke(0,[0,1],[0]),stroke(1,[4],[]),stroke(2,[5],[2])],
		barlines:[],heads:[],stems:[],signals:[],links:{headStem:[]}}
	const [x,y]=point([16,28])
	if(crossing)relations.barlines.push({U:frame.d[0]*x+frame.d[1]*y,staves:[0]})
	const masses=[{id:0,x:nodes[v].x,y:nodes[v].y,holes:0,nodes:[v]}]
	const input={res:{graph:{nodes,edges,masses},lines},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,crossing||broken?0:1)
	if(ps.length){
		relations.heads.push({id:9,x,y,staff:0})
		assert.deepEqual(candidates(input,im),[])
		relations.heads.pop()
		relations.unexplained.push(stroke(3,[5],[2]))
		assert.deepEqual(candidates(input,im),[])
		relations.unexplained.pop()
		apply(input,ps[0])
		assert.deepEqual(relations.heads[0].stems,[0])
		assert.equal(relations.signals[0].flags,1)
		assert.equal(relations.heads[0].duration,null)
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
