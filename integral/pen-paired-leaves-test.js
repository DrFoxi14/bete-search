'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-paired-leaves')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const ledger of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const tip=node(23,8),u=node(23,14),v=node(23,21),j=node(23,30)
	add(tip,u,0)
	add(u,v,0)
	add(v,j,0)
	add(node(6,21),v,1)
	add(v,node(32,21),1)
	add(v,node(14,28),2)
	add(j,node(15,37),3)
	add(j,node(25,33),3)
	nodes[v].through=[[3,4]]
	if(!broken)nodes[v].through.push([1,2])
	nodes[j].through=[[6,7]]
	const stroke=(id,es)=>({id,edges:es,kind:'trăsătură',staves:[0],touches:{heads:[],rows:[[0,1]]}})
	const unexplained=[stroke(0,[0,1,2]),stroke(1,[5]),stroke(2,[6,7])]
	if(ledger){
		add(j,node(6,30),4)
		add(j,node(35,30),4)
		nodes[j].through.push([8,9])
		unexplained.push(stroke(3,[8,9]))
	}
	const lines=Array.from({length:5},(_,id)=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const frame={d:[[1,0],[0,1],[-1,0],[0,-1]][turn],n:[[0,1],[-1,0],[0,-1],[1,0]][turn]}
	const dot=([a,b],[x,y])=>a*x+b*y
	const rows=[14,21].map((y,i)=>({lineIds:i?[1]:[],b:lean/4,
		a:dot(frame.n,point([0,y]))-lean*dot(frame.d,point([0,y]))/4}))
	const relations={frame,staves:[{id:0,rows}],symbols:[],unexplained,heads:[],stems:[],signals:[],links:{headStem:[]}}
	const input={res:{graph:{nodes,edges},lines},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,broken?0:1,JSON.stringify({turn,lean,ledger,broken}))
	if(ps.length){
		assert.equal(ps[0].ledger,ledger?3:null)
		rows[1].lineIds=[]
		assert.equal(candidates(input,im).length,1)
		unexplained[1].touches.rows=[]
		assert.deepEqual(candidates(input,im),[])
		unexplained[1].touches.rows=[[0,1]]
		apply(input,ps[0])
		assert.deepEqual(relations.stems[0].heads,[0,1])
		assert(relations.heads.every(h=>h.duration===null&&h.stems[0]===0))
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
console.log({cases})
