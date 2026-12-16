'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-window')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const reversed of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const base=node(12,16),a=node(12,24),b=node(12,31),tip=node(12,37),v=node(29,24)
	add(base,a,0)
	add(a,b,0)
	add(b,tip,0)
	add(node(5,16),base,1)
	add(base,node(34,16),1)
	add(node(4,24),a,2)
	add(a,v,2)
	add(b,v,3)
	add(node(16,6),node(19,10),4)
	nodes[base].through=[[3,4]]
	nodes[a].through=[[0,1],[5,6]]
	if(!broken)nodes[b].through=[[1,2]]
	const lines=Array.from({length:5},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const frame={d:[[1,0],[0,1],[-1,0],[0,-1]][turn],n:[[0,1],[-1,0],[0,-1],[1,0]][turn]}
	const dot=([a,b],[x,y])=>a*x+b*y
	const rows=[8,16,24].map((y,i)=>({lineIds:[i],b:lean/4,
		a:dot(frame.n,point([0,y]))-lean*dot(frame.d,point([0,y]))/4}))
	const stroke=(id,es,rows)=>({id,kind:'trăsătură',staves:[0],edges:es,touches:{heads:[],stems:[],rows:rows.map(k=>[0,k])}})
	const shaft=stroke(0,[0,1,2],[1,2]),body=stroke(1,[8],[0])
	const relations={frame,staves:[{id:0,rows}],barlines:[],symbols:[],unexplained:[shaft,body],
		heads:[],stems:[],signals:[],links:{headStem:[],accidentalHead:[]}}
	if(reversed){
		relations.heads.push({id:0,staff:0,stems:[0]})
		relations.stems.push({id:0,heads:[0],beams:[],lineIds:[3]})
		shaft.touches.stems=[0]
		relations.signals.push({kind:'steag-ambiguu',items:[{kind:shaft.kind,id:0}],stems:[0],heads:[0]})
	}else relations.unexplained.push(stroke(2,[7],[2]))
	const input={res:{graph:{nodes,edges},lines},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,broken?0:1)
	if(ps.length){
		relations.barlines.push({U:dot(frame.d,point([20,22])),staves:[0]})
		assert.deepEqual(candidates(input,im),[])
		relations.barlines.pop()
		relations.unexplained.push(stroke(3,[8],[0]))
		assert.deepEqual(candidates(input,im),[])
		relations.unexplained.pop()
		apply(input,ps[0])
		assert.equal(relations.stems.length,1)
		assert.deepEqual(relations.heads[0].stems,[relations.stems[0].id])
		assert.equal(relations.heads[0].duration,null)
		assert.equal(relations.signals.at(-1).flags,1)
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
