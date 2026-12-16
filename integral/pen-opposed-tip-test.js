'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-opposed-tip')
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
	const start=node(20,9),a=node(20,14),b=node(20,20),tip=node(20,23)
	const near=node(10,14),anchor=node(10,9)
	add(start,a,0)
	add(a,b,0)
	add(b,tip,0)
	add(near,a,1)
	add(a,node(30,14),1)
	add(node(10,20),b,2)
	add(b,node(30,20),2)
	add(near,anchor,3)
	add(anchor,node(17,9),4)
	nodes[a].through=[[0,1],[3,4]]
	nodes[b].through=[[1,2],[5,6]]
	const frame={d:[[1,0],[0,1],[-1,0],[0,-1]][turn],n:[[0,1],[-1,0],[0,-1],[1,0]][turn]}
	const dot=([a,b],[x,y])=>a*x+b*y
	const rows=[14,20,27,34].map((y,i)=>({lineIds:[i+1],b:lean/4,
		a:dot(frame.n,point([0,y]))-lean*dot(frame.d,point([0,y]))/4}))
	const lines=Array.from({length:5},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const [x,y]=point([16,29])
	im.v[y*size+x]=1
	const masses=[{id:0,x,y,nodes:[],runs:[[y,x,x]]}]
	const stems=[{id:0,staff:0,lineIds:[0],beams:[],heads:[],headPoint:point([20,23]),freePoint:point([20,9]),
		beamCount:0,alternatives:[],inkPath:{from:start,to:tip,edges:[0,1,2]}},
		{id:1,staff:0,heads:[0],beams:[],headPoint:point([16,29]),freePoint:point([16,36])},
		{id:2,staff:0,heads:[1],lineIds:[3],beams:[0],freePoint:point([10,9])}]
	const relations={frame,stems,staves:[{id:0,rows}],heads:[{id:0,staff:0,x,y,stems:[1]}],unexplained:[],
		beams:[{id:0,stems:[2,3],lineIds:[4]}],signals:[{kind:'punte-deschisă',stems:[0,2,3],near:[1]}],
		links:{headStem:[{headId:0,stemId:1}],beamStem:[]},barlines:[]}
	const input={res:{graph:{nodes,edges,masses},lines},relations}
	if(crossing)relations.barlines.push({staves:[0],U:dot(frame.d,point([18,30]))})
	if(broken)nodes[a].through=[]
	const ps=candidates(input,im)
	assert.equal(ps.length,crossing||broken?0:1)
	if(ps.length){
		assert.equal(ps[0].extension.beam,0)
		const [u,v]=point([18,28])
		relations.heads.push({id:9,x:u,y:v,staff:0,stems:[]})
		assert.deepEqual(candidates(input,im),[])
		relations.heads.pop()
		im.v[y*size+x]=0
		assert.deepEqual(candidates(input,im),[])
		im.v[y*size+x]=1
		apply(input,ps[0])
		assert.deepEqual(relations.heads[0].stems,[0])
		assert.deepEqual(relations.signals[0].near,[])
		assert.equal(relations.beams[0].optionalRung,0)
		assert.equal(relations.signals.at(-1).prior.stem.id,1)
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
