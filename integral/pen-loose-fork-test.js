'use strict'
const assert=require('node:assert/strict')
const {candidates,apply,matching}=require('./pen-loose-fork')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const tail of [false,true])for(const broken of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const j=node(18,14)
	add(node(10,14),j,0)
	add(j,node(25,14),0)
	add(node(19,8),j,1)
	if(tail)add(j,node(17,18),1)
	if(!broken)nodes[j].through=[[0,1]]
	const lines=[0,1].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const frame={d:[[1,0],[0,1],[-1,0],[0,-1]][turn],n:[[0,1],[-1,0],[0,-1],[1,0]][turn]}
	const proj=(d,p)=>d[0]*p[0]+d[1]*p[1]
	const stems=[{id:0,staff:0,beams:[0],heads:[],headPoint:point([16,23]),freePoint:point([16,34])},
		{id:1,staff:0,heads:[0],beams:[0],headPoint:point([32,23]),freePoint:point([32,34])}]
	const ledger={kind:'trăsătură',id:10,edges:[0,1]}
	if(tail)Object.assign(ledger,{class:'linie-suplimentară',ledgerHeads:[0]})
	const relations={frame,stems,heads:[{id:0,stems:[1]}],beams:[{id:0,stems:[0,1]}],signals:[],links:{headStem:[]},
		unexplained:[ledger],symbols:[],staves:[{id:0,rows:[23,29].map(y=>({a:proj(frame.n,point([0,y]))-lean*proj(frame.d,point([0,y]))/4,b:lean/4}))}]}
	const input={res:{graph:{nodes,edges},lines},relations}
	const ps=candidates(input,im)
	assert.equal(ps.length,broken?0:1)
	if(!broken){
		stems[1].headPoint=point([20,23])
		assert.deepEqual(candidates(input,im),[])
		stems[1].headPoint=point([32,23])
		apply(input,ps[0])
		assert.deepEqual(stems[0].heads,[1])
		assert.deepEqual(relations.heads[1].stems,[0])
		assert.deepEqual(ledger.ledgerHeads,tail?[0,1]:[1])
		assert.deepEqual(candidates(input,im),[])
	}
	cases++
}
const a={stem:0,node:0,staff:0,dir:1},b={...a,node:1}
const c={stem:1,node:0,staff:1,dir:-1},d={...c,node:1}
const height=p=>p.node
assert.deepEqual(matching([a,b],height),[])
assert.deepEqual(matching([a,c],height),[])
assert.deepEqual(matching([a,b,c,d],height),[a,d])
assert.deepEqual(matching([a,b,c,d],()=>0),[])
assert.deepEqual(matching([a,b,c,d].map(p=>({...p,staff:0})),height),[])
console.log({cases})
