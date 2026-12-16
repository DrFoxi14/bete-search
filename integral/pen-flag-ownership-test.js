'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-ownership')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const swap of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[]
	function node(x,y){
		y+=lean*Math.floor(x/5)
		for(let i=0;i<turn;i++)[x,y]=[63-y,x]
		nodes.push({id:nodes.length,x,y,pixels:[[x,y]],masses:[],through:[]})
		return nodes.length-1
	}
	function add(a,b,line){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		edges.push(e)
		return e.id
	}
	const tip=node(18,30),v=node(18,18),w=node(36,18),end=node(22,14)
	add(tip,node(17,44),0)
	const trunk=add(tip,v,0),spur=add(tip,node(21,27),0)
	nodes[tip].through=[[add(node(8,30),tip,1),add(tip,node(46,30),1)]]
	const bridge=add(v,w,2)
	nodes[v].through=[[bridge,add(v,node(8,18),2)]]
	const mid=node(28,11),arm=[add(w,mid,3),add(mid,end,4)]
	nodes[w].masses=[0]
	const {x,y}=nodes[w],masses=[{id:0,nodes:[w],runs:[[y,x,x]]}]
	const stroke=(id,es)=>({kind:'trăsătură',id,edges:es,touches:{stems:[],heads:[],barlines:[],rows:[],beams:[]}})
	const s={id:0,staff:0,lineIds:[0],beams:[],heads:[0],freePoint:[nodes[tip].x,nodes[tip].y]}
	const flag={kind:'steag-ambiguu',source:'separat',items:[{kind:'trăsătură',id:0}],flags:1,stems:[0]}
	const rows=[{lineIds:[1]},{lineIds:[2]}]
	if(swap)rows.reverse()
	const r={signals:[flag],stems:[s],symbols:[],beams:[],staves:[{id:0,rows}],frame:{d:[[1,0],[0,1],[-1,0],[0,-1]][turn]},
		unexplained:[stroke(0,[trunk,spur]),stroke(1,arm)]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges,masses}}}
	const found=candidates(input,im)
	assert.deepEqual(found[0].arc.arm,arm)
	assert.deepEqual(found[0].arc.gap,[v,end])
	const rejected=()=>assert(!candidates(input,im)[0].arc)
	im.v[y*64+x]=0
	rejected()
	im.v[y*64+x]=255
	r.symbols.push({edges:[arm[0]]})
	rejected()
	r.symbols.pop()
	rows.splice(1,0,{lineIds:[]})
	rejected()
	rows.splice(1,1)
	const original=flag.items
	apply(input,found[0])
	assert.deepEqual(flag.prior.items,original)
	assert.equal(flag.items[0].id,1)
	assert.equal(flag.flags,1)
	assert.equal(edges.length,9)
	cases++
}
console.log({cases})
