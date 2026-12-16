'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-stitch')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const bridge of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const tip=node(15,10),mid=node(15,19),base=node(15,30)
	add(tip,mid,0)
	add(mid,base,0)
	add(tip,node(8,10),1)
	add(mid,node(8,19),2)
	const a=node(18,10),b=bridge?node(21,10):a,c=node(24,19),leaf=node(25,24)
	const start=add(tip,a,3)
	const cross=bridge?add(a,b,1):null
	const last=add(b,c,4),tail=add(c,leaf,4)
	add(a,node(18,8),1)
	const witness=bridge?add(b,node(26,10),1):null
	add(c,node(30,19),2)
	const xy=v=>[nodes[v].x,nodes[v].y]
	const s={id:0,staff:0,lineIds:[0],heads:[0],beams:[],headPoint:xy(base),freePoint:xy(tip)}
	const rows=[{lineIds:[1]},{lineIds:[2]}]
	if(reverse)rows.reverse()
	const stroke=(id,es)=>({id,edges:es,kind:'trăsătură',touches:{heads:[],stems:id?[]:[0],barlines:[],beams:[],masses:[]},
		stemContacts:id?[]:[{stem:0,at:'liber'}]})
	const r={signals:[],beams:[],symbols:[],unexplained:[stroke(0,[start]),stroke(1,[last,tail])],
		stems:[s],heads:[{id:0,staff:0,stems:[0],duration:1}],staves:[{id:0,rows}]}
	const input={res:{lines:[],graph:{nodes,edges,masses:[]}},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	assert.deepEqual(proofs[0].arm.edges,bridge?[start,cross,last,tail]:[start,last,tail])
	r.unexplained[1].touches.stems.push(2)
	assert.equal(candidates(input,im).length,0)
	r.unexplained[1].touches.stems.pop()
	const [x,y]=edges[tail].points[2]
	im.v[Math.round(y)*size+Math.round(x)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(y)*size+Math.round(x)]=1
	if(bridge){
		edges[witness].lineIds=[5]
		assert.equal(candidates(input,im).length,0)
		edges[witness].lineIds=[1]
	}
	const before=structuredClone(input.res)
	apply(input,proofs[0])
	assert.deepEqual(input.res,before)
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.signals[0].source,'pen-flag-stitch')
	assert.deepEqual(r.signals[0].items.map(t=>t.id),[0,1])
	cases++
}
console.log({cases})
