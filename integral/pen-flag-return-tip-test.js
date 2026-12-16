'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-return-tip')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const through of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const a=node(15,32),b=node(15,23),c=node(15,16),tip=node(15,10)
	const d=node(23,21),e=node(21,16),end=through?node(12,9):node(16,10)
	add(a,b,0)
	add(b,c,0)
	add(c,tip,0)
	const arm=add(d,e,1)
	const last=add(e,through?tip:end,1)
	if(through)nodes[tip].through.push([last,add(tip,end,1)])
	add(b,node(9,23),2)
	add(c,e,3)
	const mass={id:0,nodes:[tip,end],runs:[tip,end].map(i=>[nodes[i].y,nodes[i].x,nodes[i].x])}
	const xy=v=>[nodes[v].x,nodes[v].y]
	const stem=(id,u,v)=>({id,staff:0,lineIds:[id],heads:[id],beams:[],headPoint:xy(u),freePoint:xy(v)})
	const rows=[{lineIds:[2]},{lineIds:[3]}]
	if(reverse)rows.reverse()
	const r={signals:[],beams:[],beamGroups:[],symbols:[],unexplained:[],stems:[stem(0,a,tip),stem(1,d,end)],
		heads:[0,1].map(id=>({id,staff:0,stems:[id],duration:1})),links:{headStem:[0,1].map(id=>({headId:id,stemId:id}))},
		staves:[{id:0,rows}]}
	const g={nodes,edges,masses:through?[]:[mass]}
	const input={res:{lines:[],graph:g},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	assert.equal(proofs[0].stem,0)
	assert.equal(proofs[0].other,1)
	const [x,y]=edges[arm].points[2]
	im.v[Math.round(y)*size+Math.round(x)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(y)*size+Math.round(x)]=1
	r.heads[1].stems.push(0)
	assert.equal(candidates(input,im).length,0)
	r.heads[1].stems.pop()
	const prior=nodes[tip].through
	nodes[tip].through=[]
	g.masses=[]
	assert.equal(candidates(input,im).length,0)
	nodes[tip].through=prior
	if(!through)g.masses=[mass]
	r.staves[0].rows=rows.filter(q=>q.lineIds.includes(3))
	assert.equal(candidates(input,im).length,0)
	r.staves[0].rows=rows
	apply(input,proofs[0])
	assert.equal(r.heads[0].duration,null)
	assert.equal(r.heads.length,1)
	assert.equal(r.signals[0].prior.heads[0].id,1)
	assert.equal(r.signals[0].source,'pen-flag-return-tip')
	assert.deepEqual(r.unexplained[0].touches.masses,through?[]:[0])
	cases++
}
console.log({cases})
