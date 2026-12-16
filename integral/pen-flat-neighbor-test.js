'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flat-neighbor')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const compact of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const v=node(15,24),j=node(30,24),top=node(15,12),h=node(33,18)
	add(node(5,24),v,0)
	add(v,j,0)
	add(j,node(39,24),0)
	add(j,h,1)
	add(v,top,2)
	const masses=[]
	if(compact){
		const w=node(18,26)
		add(v,w,3)
		nodes[v].masses=nodes[w].masses=[0]
		masses.push({id:0,x:nodes[v].x,y:nodes[v].y,nodes:[v,w],holes:0})
	}else{
		add(v,v,3)
		edges[5].points=[[15,24],[20,20],[21,24],[15,24]].map(point)
		edges[5]=sampled(edges[5])
		for(const [x,y] of edges[5].points)im.v[Math.round(y)*size+Math.round(x)]=1
	}
	if(!broken)nodes[j].through=[[1,2]]
	const lines=Array.from({length:4},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const frame={d:[[1,0],[0,1],[-1,0],[0,-1]][turn],n:[[0,1],[-1,0],[0,-1],[1,0]][turn]}
	const relations={frame,staves:[{id:0,rows:[{lineIds:[0]}]}],symbols:[],unexplained:[],barlines:[],signals:[],
		heads:[{id:0,x:nodes[h].x,y:nodes[h].y,staff:0,stems:[0]}],stems:[{id:0,heads:[0]}],
		links:{accidentalHead:[],headStem:[{headId:0,stemId:0}]}}
	const input={res:{graph:{nodes,edges,masses},lines},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,broken?0:1)
	if(ps.length){
		const [x,y]=point([23,24])
		relations.barlines.push({U:x*frame.d[0]+y*frame.d[1],staves:[0]})
		assert.deepEqual(candidates(input,im),[])
		relations.barlines.pop()
		apply(input,ps[0])
		assert.equal(relations.symbols[0].kind,'bemol')
		assert.equal(relations.links.accidentalHead[0].head,0)
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
